import { clamp } from './math';

/**
 * 吊灯的物理。单位是像素和秒，固定步长推进，快慢不受刷新率影响。
 *
 * - 灯泡：一个有重量的点，被一根略有弹性的线拉着，线可以松，不能撑
 * - 线：两头固定在顶上和灯头上，中间十来个点自己垂、自己晃
 * - 拉绳：挂在灯泡底下的一串珠子，拉出一小段会「咔哒」一声
 *
 * 提着灯走时线会放长，松手后卷回来，灯带着惯性荡几下再停。
 */
const STEP = 1 / 480;
const GRAVITY = 2600;
const CORD_POINTS = 12;
const CHAIN_POINTS = 7;
const TENSION = 760; // 线的劲：越大弹得越短促
const TENSION_DAMPING = 15;
const AIR = 1.1; // 平时晃动的阻力
const AIR_SLOW = 2.4; // 快停下时再加一点，不拖泥带水
const AIR_REEL = 7; // 卷线时阻力大些，免得绕着顶上打转
const CHAIN_AIR = 3.4;
const CHAIN_RECOIL = 90; // 松开拉绳那一下的收势
const HAND = 34; // 灯跟手的快慢
const MAX_SPEED = 3600;

/** 拉绳拉出多少算「咔哒」，回到多少才能再拉一次 */
const PULL_TRAVEL = 22;
const PULL_CLICK = 15;
const PULL_READY = 5;

const line = (n, x, y) => Array.from({ length: n }, () => ({ x, y, px: x, py: y }));

/** 把一串点摆成总长不超过 length 的线：两头给定（tail 为空时尾巴自由） */
function relax(points, head, tail, length, rounds) {
  const n = points.length;
  const part = length / (n - 1);
  for (let k = 0; k < rounds; k += 1) {
    points[0].x = head.x;
    points[0].y = head.y;
    if (tail) {
      points[n - 1].x = tail.x;
      points[n - 1].y = tail.y;
    }
    for (let i = 0; i < n - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      // 线只会绷紧，不会往外顶：短了就让它松着
      if (d <= part) continue;
      const lockA = i === 0;
      const lockB = Boolean(tail) && i === n - 2;
      if (lockA && lockB) continue;
      const gap = ((d - part) / d) * (lockA || lockB ? 1 : 0.5);
      if (!lockA) {
        a.x += dx * gap;
        a.y += dy * gap;
      }
      if (!lockB) {
        b.x -= dx * gap;
        b.y -= dy * gap;
      }
    }
  }
}

function drift(points, from, to, keep, gravity) {
  for (let i = from; i < to; i += 1) {
    const p = points[i];
    const vx = (p.x - p.px) * keep;
    const vy = (p.y - p.py) * keep;
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy + gravity;
  }
}

/**
 * size：{ radius 灯泡半径, neck 灯头到灯泡中心, cord 线长, chain 拉绳长 }
 * onClick：拉绳拉到位时调用
 */
export function createLamp({ x, size, onClick }) {
  const lamp = {
    size,
    anchor: { x, y: 0 },
    bulb: { x, y: -size.radius * 2, vx: 0, vy: 0 },
    tilt: 0, // 灯身歪多少（弧度），0 是垂直向下
    tiltSpeed: 0,
    cordLength: size.cord,
    reelSpeed: 0,
    cord: line(CORD_POINTS, x, 0),
    chain: line(CHAIN_POINTS, x, 0),
    pulled: 0, // 拉绳被拉出来的长度
    hand: null, // { part: 'bulb' | 'chain', x, y }
    awake: true,
  };
  let armed = true;
  let spare = 0;
  let quiet = 0;

  const cap = { x: 0, y: 0 };
  const foot = { x: 0, y: 0 };
  const placeEnds = () => {
    const sin = Math.sin(lamp.tilt);
    const cos = Math.cos(lamp.tilt);
    const { bulb } = lamp;
    cap.x = bulb.x - sin * lamp.size.neck;
    cap.y = bulb.y - cos * lamp.size.neck;
    foot.x = bulb.x + sin * (lamp.size.radius + 3);
    foot.y = bulb.y + cos * (lamp.size.radius + 3);
  };

  const step = () => {
    const h = STEP;
    const { bulb, anchor, hand } = lamp;
    const top = anchor.y;
    const { radius, neck, cord: restCord, chain: restChain } = lamp.size;

    // 线长：拿在手里就够到手，松开以后像卷尺一样收回去
    const toBulbX = bulb.x - anchor.x;
    const toBulbY = bulb.y - top;
    const reach = Math.hypot(toBulbX, toBulbY) || 1e-6;
    if (hand && (hand.part === 'bulb' || reach > restCord + neck + 30)) {
      lamp.cordLength = Math.max(restCord, reach - neck + 6);
      lamp.reelSpeed = 0;
    } else {
      const w = 9;
      lamp.reelSpeed += (w * w * (restCord - lamp.cordLength) - 1.75 * w * lamp.reelSpeed) * h;
      lamp.cordLength += lamp.reelSpeed * h;
    }
    const reeling = clamp((lamp.cordLength - restCord) / 60, 0, 1);

    let ax = 0;
    let ay = GRAVITY;
    let air = AIR + AIR_REEL * reeling + AIR_SLOW * clamp(1 - Math.hypot(bulb.vx, bulb.vy) / 70, 0, 1);

    // 线绷紧时才有拉力
    const stretch = reach - (lamp.cordLength + neck);
    if (stretch > 0) {
      const nx = toBulbX / reach;
      const ny = toBulbY / reach;
      const out = bulb.vx * nx + bulb.vy * ny;
      const pull = Math.max(0, TENSION * stretch + TENSION_DAMPING * out);
      ax -= nx * pull;
      ay -= ny * pull;
    }

    placeEnds();
    if (hand?.part === 'bulb') {
      ax = HAND * HAND * (hand.x - bulb.x);
      ay = HAND * HAND * (hand.y - bulb.y);
      air = 2 * HAND;
    } else if (hand) {
      // 先把珠子从灯里拉出来，拉到头才拖得动灯
      const dx = hand.x - foot.x;
      const dy = hand.y - foot.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const extra = d - restChain;
      lamp.pulled = clamp(extra, 0, PULL_TRAVEL);
      const force = 240 * lamp.pulled + 900 * Math.max(0, extra - PULL_TRAVEL);
      ax += (dx / d) * force;
      ay += (dy / d) * force;
      if (extra > PULL_TRAVEL) air += 16;
    }
    if (!hand || hand.part === 'bulb') lamp.pulled *= Math.exp(-26 * h);

    if (armed && lamp.pulled > PULL_CLICK) {
      armed = false;
      onClick?.();
    } else if (!armed && lamp.pulled < PULL_READY) {
      armed = true;
    }

    bulb.vx += ax * h;
    bulb.vy += ay * h;
    const keep = Math.exp(-air * h);
    bulb.vx *= keep;
    bulb.vy *= keep;
    const speed = Math.hypot(bulb.vx, bulb.vy);
    if (speed > MAX_SPEED && !hand) {
      bulb.vx *= MAX_SPEED / speed;
      bulb.vy *= MAX_SPEED / speed;
    }
    bulb.x += bulb.vx * h;
    bulb.y += bulb.vy * h;
    // 甩得太高会碰到顶
    const ceiling = top + radius * 0.6;
    if (!hand && bulb.y < ceiling && bulb.vy < 0 && reach < lamp.cordLength + neck) {
      bulb.vy *= -0.25;
    }

    // 灯身跟着线的方向歪；拿在手里时只歪一点，走得快会往后仰
    const along = Math.atan2(toBulbX, Math.max(8, toBulbY));
    const goal = hand?.part === 'bulb' ? clamp(along * 0.3 - bulb.vx * 0.00035, -0.7, 0.7) : along;
    const wt = 24;
    lamp.tiltSpeed += (wt * wt * (goal - lamp.tilt) - 0.9 * wt * lamp.tiltSpeed) * h;
    lamp.tilt += lamp.tiltSpeed * h;

    placeEnds();
    const span = Math.hypot(cap.x - anchor.x, cap.y - top);
    drift(lamp.cord, 1, CORD_POINTS - 1, Math.exp(-3.2 * h), GRAVITY * h * h * 0.7);
    relax(lamp.cord, { x: anchor.x, y: top }, cap, Math.max(span, lamp.cordLength), 6);
    // 刚松手、绳子正往回缩：缩得快，但不把绳头甩上去
    const recoil = hand?.part === 'chain' ? 0 : clamp(lamp.pulled / 3, 0, 1);
    drift(lamp.chain, 1, CHAIN_POINTS, Math.exp(-(CHAIN_AIR + CHAIN_RECOIL * recoil) * h), GRAVITY * h * h);
    relax(lamp.chain, foot, hand?.part === 'chain' ? hand : null, restChain + lamp.pulled, 6);
    return speed;
  };

  /** 往前走 seconds 秒；停稳后 awake 变成 false */
  lamp.advance = (seconds) => {
    spare = Math.min(spare + seconds, 0.05);
    let speed = 0;
    while (spare >= STEP) {
      speed = step();
      spare -= STEP;
    }
    const tail = lamp.chain[CHAIN_POINTS - 1];
    const tailSpeed = Math.hypot(tail.x - tail.px, tail.y - tail.py) / STEP;
    const calm =
      !lamp.hand && speed < 4 && tailSpeed < 7 && Math.abs(lamp.tilt) < 0.005 && Math.abs(lamp.cordLength - lamp.size.cord) < 0.4;
    quiet = calm ? quiet + seconds : 0;
    lamp.awake = quiet < 0.2;
  };

  /** 推它一下（速度，像素/秒） */
  lamp.kick = (vx, vy) => {
    lamp.bulb.vx += vx;
    lamp.bulb.vy += vy;
    quiet = 0;
    lamp.awake = true;
  };

  /** 直接摆成静止垂着的样子 */
  lamp.settle = () => {
    const { anchor, bulb } = lamp;
    lamp.cordLength = lamp.size.cord;
    lamp.reelSpeed = 0;
    lamp.tilt = 0;
    lamp.tiltSpeed = 0;
    lamp.pulled = 0;
    lamp.hand = null;
    const top = anchor.y;
    bulb.x = anchor.x;
    bulb.y = top + lamp.size.cord + lamp.size.neck;
    bulb.vx = 0;
    bulb.vy = 0;
    placeEnds();
    [
      [lamp.cord, top, cap.y],
      [lamp.chain, foot.y, foot.y + lamp.size.chain],
    ].forEach(([points, from, to]) =>
      points.forEach((p, i) => {
        p.x = anchor.x;
        p.y = from + ((to - from) * i) / (points.length - 1);
        p.px = p.x;
        p.py = p.y;
      })
    );
    lamp.awake = false;
  };

  lamp.wake = () => {
    quiet = 0;
    lamp.awake = true;
  };
  lamp.cap = cap;
  lamp.foot = foot;
  placeEnds();
  return lamp;
}
