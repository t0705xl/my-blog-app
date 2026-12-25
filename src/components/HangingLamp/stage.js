import { sunDirection } from '../../utils/sky';
import { beijingNow } from '../../utils/time';
import { followGlass, lightGlass } from '../LiquidGlass/glassTone';
import { clamp, ease } from './math';
import { createLamp } from './physics';
import { createShade } from './shade';
import { createSlip } from './slip';

/** 两种挂法：两侧留白够宽时挂一盏大的；窄屏挂一盏小的，在顶栏两块玻璃中间 */
const LARGE = { name: 'large', radius: 31, neck: 41, cord: 58, chain: 30, watts: 1 };
const SMALL = { name: 'small', radius: 16, neck: 21, cord: 13, chain: 13, watts: 0.6 };

const SPARK_SECONDS = 0.85;

/** 过每一个点的平滑曲线 */
function smoothPath(points) {
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const e = points[Math.min(points.length - 1, i + 2)];
    d += `C${(b.x + (c.x - a.x) / 6).toFixed(1)} ${(b.y + (c.y - a.y) / 6).toFixed(1)} ${(c.x - (e.x - b.x) / 6).toFixed(1)} ${(c.y - (e.y - b.y) / 6).toFixed(1)} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
  }
  return d;
}

/** 这个窗口宽度下灯挂在哪里、挂多大；放不下时返回 null */
function findPlace() {
  const width = document.documentElement.clientWidth;
  const wrapRight = (width + Math.min(1120, width - 40)) / 2;
  const gutter = width - wrapRight;
  if (gutter >= 70) return { x: wrapRight + Math.min(gutter / 2, 104), size: LARGE };
  const edge = (selector, side) => {
    const el = document.querySelector(selector);
    return el?.offsetWidth ? el.getBoundingClientRect()[side] : null;
  };
  const left = edge('.header-brand', 'right');
  const right = edge('.header-nav', 'left') ?? edge('.header-tools', 'left');
  if (left === null || right === null || right - left < 52) return null;
  return { x: (left + right) / 2, size: SMALL };
}

/**
 * 白天灯在纸上的影子落在哪边、多远。把页面当成摊在桌上的一张纸，上北右东：
 * 太阳从哪边来，影子就往另一边去，太阳越低拖得越远。天黑以后按屋里的顶灯算。
 */
function sunShadow() {
  const [west, up, south] = sunDirection(beijingNow());
  if (up < 0.04) return [7, 20];
  const across = Math.hypot(west, south) || 1e-6;
  const far = Math.min(44, (24 * across) / up);
  return [(west / across) * far, (-south / across) * far];
}

/**
 * 吊灯的总管：推进物理，把位置写到页面上，在深色下打光。
 * 只在有东西动的时候逐帧运行，停稳后一帧也不画。
 *
 * parts：{ layer, cast, cord, chain, body, pull, slip, spark, shade, canvas } 都是 DOM 元素
 * calm：系统要求减少动态效果时返回 true
 * onSwitch：拉绳拉到位；onCarry(dark)：开始提着灯走
 */
export function createStage({ parts, calm, onSwitch, onCarry }) {
  const place = findPlace();
  const lamp = createLamp({ x: place?.x ?? 0, size: place?.size ?? LARGE, onClick: onSwitch });

  let shown = Boolean(place);
  let tucked = false;
  let outdoors = false; // 背后是天空，影子没有地方落
  let dark = false;
  let power = 0; // 灯丝亮到几成
  let focus = 0; // 屋里暗到几成：提着灯时是 1
  let glow = 0; // 刚开灯后屋里再暗一会儿，看清影子
  let flash = 0; // 白天灯关着，落一滴光时灯丝闪一下
  let shine = ''; // 已经写到页面上的亮度
  let shadow = sunShadow();
  let trip = null; // 点一下灯时自动拉一次绳
  let spark = null; // 正在落的一滴光
  let frame = 0;
  let last = 0;
  let followedAt = 0;
  let lastScroll = window.scrollY;
  let disposed = false;

  function wake() {
    if (frame || disposed || !shown) return;
    last = performance.now() - 1000 / 60;
    frame = requestAnimationFrame(tick);
  }

  const slip = createSlip(parts.slip, { calm, wake });
  const shade = createShade({ box: parts.shade, canvas: parts.canvas, wake });
  const pullEnd = () => lamp.chain[lamp.chain.length - 1];

  /* ---------- 画 ---------- */

  const paintLamp = () => {
    const { bulb, size, cord, chain, tilt } = lamp;
    const r = size.radius;
    const end = pullEnd();
    parts.cord.setAttribute('d', smoothPath(cord));
    parts.chain.setAttribute('d', smoothPath(chain));
    parts.body.style.transform = `translate3d(${(bulb.x - r).toFixed(2)}px, ${(bulb.y - r).toFixed(2)}px, 0)`;
    parts.body.style.setProperty('--tilt', `${(-tilt).toFixed(4)}rad`);
    parts.pull.style.transform = `translate3d(${end.x.toFixed(2)}px, ${end.y.toFixed(2)}px, 0)`;
    parts.cast.style.transform = `translate3d(${(bulb.x + shadow[0] - r * 1.15).toFixed(2)}px, ${(bulb.y + shadow[1] - r * 1.15).toFixed(2)}px, 0)`;
    const next = Math.max(power, flash).toFixed(3);
    if (next !== shine) {
      shine = next;
      parts.layer.style.setProperty('--power', shine);
      parts.cast.style.opacity = (1 - shine).toFixed(3);
    }
    parts.cast.hidden = !shown || tucked || outdoors || power === 1;
  };

  // 小灯挂着时没有大灯亮；提在手里要照得清，就一样亮
  const paintLight = () => {
    const { watts } = lamp.size;
    const light = { x: lamp.bulb.x, y: lamp.bulb.y, power: power * (watts + (1 - watts) * focus) };
    shade.paint({ ...light, focus });
    lightGlass(shown && !tucked ? light : { ...light, power: 0 });
  };

  /** 一滴光往下落：越落越快，横着慢慢靠过去 */
  const paintSpark = (dt) => {
    if (!spark) return;
    const { target, from, done } = spark;
    spark.t = Math.min(1, spark.t + dt / SPARK_SECONDS);
    const { t } = spark;
    if (t >= 1 || !target.isConnected) {
      spark = null;
      parts.spark.hidden = true;
      done();
      return;
    }
    const r = target.getBoundingClientRect();
    const x = from.x + (r.left + r.width / 2 - from.x) * t * t * (3 - 2 * t);
    const y = from.y + (r.top + r.height / 2 - from.y) * t * t;
    const wide = 0.6 + 0.4 * Math.min(1, t * 6);
    parts.spark.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${wide.toFixed(3)}, ${(0.7 + t * 0.9).toFixed(3)})`;
  };

  /* ---------- 逐帧 ---------- */

  /** 自动拉绳：0.11 秒拉到底，停一下松手，等绳子缩回去；中途又点了几下就接着拉 */
  const advanceTrip = (dt) => {
    trip.t += dt;
    if (trip.t < 0.17) {
      const down = clamp(trip.t / 0.11, 0, 1);
      lamp.hand = { part: 'chain', x: trip.x, y: trip.y + 27 * down * (2 - down) };
      return;
    }
    lamp.hand = null;
    if (trip.t < 0.27) return;
    trip = trip.more ? { ...trip, t: 0, more: trip.more - 1 } : null;
  };

  function tick(now) {
    frame = 0;
    if (disposed) return;
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;

    if (trip) advanceTrip(dt);
    if (lamp.awake) lamp.advance(dt);

    const carrying = dark && lamp.hand?.part === 'bulb';
    glow = Math.max(0, glow - dt);
    const powerGoal = dark ? 1 : 0;
    const focusGoal = carrying || glow > 0 ? 1 : 0;
    power = ease(power, powerGoal, dark ? 11 : 16, dt);
    focus = ease(focus, focusGoal, focusGoal ? 9 : 2, dt);
    flash = flash < 0.004 ? 0 : flash * Math.exp(-3.6 * dt);
    if (Math.abs(power - powerGoal) < 0.003) power = powerGoal;
    if (Math.abs(focus - focusGoal) < 0.003) focus = focusGoal;
    shade.advance(dt);

    paintLamp();
    slip.step(dt, pullEnd());
    paintSpark(dt);
    // 轮播正在滑：它那边每一帧摆好位置后会来叫，等它摆好再打光，影子才不会慢一拍
    if (now - followedAt > 60) paintLight();

    const fading = power !== powerGoal || focus !== focusGoal || glow > 0 || flash > 0;
    if (lamp.awake || trip || spark || slip.moving || shade.moving || fading) frame = requestAnimationFrame(tick);
  }

  /* ---------- 外面发生的事 ---------- */

  // 看天空、看年轮是满屏的画面，灯先收上去；登录页背后也是天，灯留着，只是没有影子
  const lookAround = () => {
    const before = [tucked, outdoors].join();
    tucked = Boolean(document.querySelector('.year-map :is(.atmos-sky, .year-ring-view)'));
    outdoors = Boolean(document.querySelector('.auth-sky'));
    if (before === [tucked, outdoors].join()) return;
    parts.layer.classList.toggle('is-tucked', tucked);
    wake();
  };

  const onScroll = () => {
    const { scrollY } = window;
    const dy = scrollY - lastScroll;
    lastScroll = scrollY;
    // 大幅跳转（换页、回顶）不算
    if (!calm() && Math.abs(dy) < 600 && !lamp.hand) lamp.kick(clamp(-dy * 1.5, -60, 60), clamp(-dy * 1.1, -46, 46));
    if (dark || !calm()) wake();
  };

  const applySize = () => {
    parts.layer.dataset.size = lamp.size.name;
    parts.cast.dataset.size = lamp.size.name;
  };

  const onResize = () => {
    const next = findPlace();
    shown = Boolean(next);
    parts.layer.hidden = !shown;
    parts.cast.hidden = !shown;
    if (!next) return;
    const resized = lamp.size !== next.size;
    lamp.anchor.x = next.x;
    lamp.size = next.size;
    applySize();
    if (resized || calm()) lamp.settle();
    lamp.wake();
    wake();
  };

  const watch = new MutationObserver(lookAround);
  watch.observe(document.querySelector('.app-main'), { childList: true, subtree: true });
  const unfollow = followGlass(() => {
    if (!dark) return;
    followedAt = performance.now();
    paintLight();
    wake();
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);

  applySize();
  parts.layer.hidden = !shown;
  lookAround();

  return {
    lamp,

    /** 灯泡在窗口里的位置；灯收着时是 null */
    source: () => (shown && !tucked ? { x: lamp.bulb.x, y: lamp.bulb.y } : null),

    /** 从顶上掉下来，弹两下停住 */
    enter() {
      if (calm()) lamp.settle();
      else lamp.bulb.x -= 15;
      wake();
    },

    /** 明暗换了。instant：一打开页面就是这样；byHand：是拉绳换的 */
    setDark(next, { instant = false, byHand = false } = {}) {
      dark = next;
      const show = dark && !instant && !calm();
      glow = show ? 0.8 : 0;
      focus = show ? 0.8 : 0;
      power = dark ? (instant ? 1 : 0.55) : 0;
      shade.turn(dark, instant);
      if (!byHand && !instant && !calm()) lamp.kick(dark ? -210 : 160, 60);
      // 换主题的光晕要拍下「开了灯」的样子，这一帧必须当场画好
      paintLamp();
      paintLight();
      wake();
    },

    /** 换了页面 */
    leave() {
      shadow = sunShadow();
      shade.leave();
      lookAround();
      wake();
    },

    /** 手刚碰到灯：趁没动先把要用的准备好 */
    warm: () => shade.warm(),

    grab(part, x, y) {
      trip = null;
      lamp.hand = { part, x, y };
      if (part === 'bulb') onCarry?.(dark);
      lamp.wake();
      wake();
    },
    drag(x, y) {
      if (!lamp.hand) return;
      lamp.hand.x = x;
      lamp.hand.y = y;
      lamp.wake();
      wake();
    },
    drop() {
      lamp.hand = null;
      if (calm()) lamp.settle();
      lamp.wake();
      wake();
    },

    /** 点一下：绳子自己拉一次 */
    pullOnce() {
      if (calm()) {
        onSwitch();
        return;
      }
      if (trip) {
        trip.more = Math.min(3, trip.more + 1);
        return;
      }
      const { x, y } = pullEnd();
      trip = { t: 0, x, y, more: 0 };
      lamp.wake();
      wake();
    },

    /** 指针从灯旁边扫过去，带它一下 */
    brush(vx, vy) {
      if (calm() || lamp.hand) return;
      lamp.kick(clamp(vx * 0.35, -240, 240), clamp(vy * 0.2, -120, 120));
      wake();
    },

    // 小灯底下就是正文，纸条不能一直挡着：过一会儿自己卷上去，下次打开再说
    hangSlip: () => slip.hang(pullEnd(), lamp.size === SMALL ? 7 : 0),
    furlSlip: slip.furl,
    dropSlip: slip.drop,

    /** 灯泡底下落一滴光，落到 target 上时调用 done */
    dropSpark(target, done) {
      if (calm() || !shown || tucked || document.hidden || spark) {
        done();
        return;
      }
      spark = { t: 0, target, from: { ...lamp.foot }, done };
      parts.spark.hidden = false;
      if (!dark) flash = 1;
      lamp.kick(0, -90);
      wake();
    },

    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      unfollow();
      watch.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      slip.dispose();
      shade.dispose();
      spark?.done();
    },
  };
}
