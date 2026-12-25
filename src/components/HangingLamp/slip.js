import { clamp, ease } from './math';

const LENGTH = 74; // 当作多长的摆
const GRAVITY = 2600;
const STEPS = 6;

/**
 * 挂在绳头上的纸条。自己也是一个小摆，绳头动它就跟着晃；用过以后松脱，飘下去。
 * calm：系统要求减少动态效果时返回 true；wake：要动了，叫总管开始逐帧运行
 */
export function createSlip(el, { calm, wake }) {
  const slip = { state: 'none', furling: false, open: 0, angle: 0, spin: 0, x: 0, y: 0, vx: 0, vy: 0 };
  let timer = 0;

  const hide = () => {
    slip.state = 'none';
    el.hidden = true;
  };

  const furl = () => {
    if (slip.state !== 'hang') return;
    if (calm()) hide();
    slip.furling = true;
    wake();
  };

  const swing = (dt, end) => {
    const vx = (end.x - slip.x) / dt;
    const vy = (end.y - slip.y) / dt;
    const ax = clamp((vx - slip.vx) / dt, -9000, 9000);
    const ay = clamp((vy - slip.vy) / dt, -2000, 2000);
    for (let i = 0; i < STEPS; i += 1) {
      const force = -ax * Math.cos(slip.angle) - (GRAVITY - ay) * Math.sin(slip.angle);
      slip.spin += ((force / LENGTH - 3.4 * slip.spin) * dt) / STEPS;
      slip.angle = clamp(slip.angle + (slip.spin * dt) / STEPS, -1.3, 1.3);
    }
    Object.assign(slip, { x: end.x, y: end.y, vx, vy });
    slip.open = ease(slip.open, slip.furling ? 0 : 1, 11, dt);
    if (slip.furling && slip.open < 0.02) hide();
  };

  const fall = (dt) => {
    const sway = Math.sin(slip.y / 46);
    slip.vy = Math.min(slip.vy + 1500 * dt, 460);
    slip.spin += (sway * 9 - slip.spin * 1.4) * dt;
    slip.angle += slip.spin * dt;
    slip.x += (slip.vx + sway * 90) * dt;
    slip.y += slip.vy * dt;
    if (slip.y > window.innerHeight + 40) hide();
  };

  return {
    get moving() {
      if (slip.state === 'hang') return slip.furling || slip.open < 0.995 || Math.abs(slip.spin) > 0.02;
      return slip.state === 'fall';
    },

    /** 挂到绳头上。给了 seconds，就过这么久自己卷上去 */
    hang(end, seconds) {
      Object.assign(slip, { state: 'hang', furling: false, open: calm() ? 1 : 0, angle: 0, spin: 0, x: end.x, y: end.y, vx: 0, vy: 0 });
      el.hidden = false;
      clearTimeout(timer);
      if (seconds) timer = setTimeout(furl, seconds * 1000);
      wake();
    },

    /** 用不上了：卷回去 */
    furl,

    /** 用过了：从绳头上松脱，飘下去 */
    drop() {
      if (slip.state !== 'hang') return;
      clearTimeout(timer);
      if (calm()) {
        hide();
        return;
      }
      slip.state = 'fall';
      slip.vx = clamp(slip.vx * 0.3, -80, 80) - 30;
      slip.vy = -60;
      wake();
    },

    /** end：绳头在哪里 */
    step(dt, end) {
      if (slip.state === 'hang') swing(dt, end);
      else if (slip.state === 'fall') fall(dt);
      if (slip.state === 'none') return;
      el.style.transform =
        `translate3d(${slip.x.toFixed(2)}px, ${slip.y.toFixed(2)}px, 0) ` +
        `rotate(${(-slip.angle).toFixed(4)}rad) scaleY(${slip.open.toFixed(3)})`;
    },

    dispose: () => clearTimeout(timer),
  };
}
