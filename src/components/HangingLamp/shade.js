import { createLight } from './light';
import { clamp, ease } from './math';
import { createSurvey, paintRelief, reliefKey } from './relief';

const MARGIN = 220; // 画布比窗口上下各多出多少，滚动时不用每一帧重画高度图
const LAMP_HEIGHT = 104; // 灯离纸面多高：越低影子越长
const MAX_RATIO = 1.5; // 影子本来就是软的，不用按高分屏的全部像素算

/**
 * 灯光层：把页面量成一张高度图，按灯的位置给它打光、投影子。
 * 没有 WebGL2 时什么也不画，灯照样能拉、能提。
 *
 * box 是盖住整页的容器，canvas 是里面的画布；wake：要动了，叫总管开始逐帧运行
 */
export function createShade({ box, canvas, wake }) {
  let on = false;
  let light = null;
  let failed = false;
  let map = null; // 高度图
  let stale = true; // 高度图要重画
  let drawnKey = '';
  let canvasTop = -1;
  let groups = null; // 量好的页面
  let survey = null; // 正在分片量的那一遍
  let relief = 0; // 影子显出来几成
  let reliefGoal = 0;
  let scrolling = false;
  let measureTimer = 0;
  let sliceTimer = 0;
  let scrollTimer = 0;
  let disposed = false;

  const prepare = () => {
    if (light || failed) return;
    try {
      light = createLight(canvas);
    } catch (error) {
      console.warn(error);
    }
    failed = !light;
    map ??= document.createElement('canvas');
    stale = true;
  };

  /* ---------- 量页面 ---------- */

  const take = (measured) => {
    groups = measured;
    stale = true;
    reliefGoal = 1;
  };

  /** 马上要用：先量窗口里看得见的这一段 */
  const measureNow = () => {
    const root = document.querySelector('.app-shell');
    if (!root) return;
    const quick = createSurvey(root, window.scrollY - MARGIN, window.scrollY + window.innerHeight + MARGIN);
    quick.run();
    take(quick.finish());
  };

  /** 空闲时分片把整页量完，之后滚到哪里都不用再量 */
  const measureAll = () => {
    const root = document.querySelector('.app-shell');
    if (!root) return;
    const mine = createSurvey(root);
    survey = mine;
    const slice = () => {
      if (disposed || survey !== mine) return;
      if (mine.run(4)) {
        survey = null;
        take(mine.finish());
        wake();
      } else {
        sliceTimer = setTimeout(slice, scrolling ? 60 : 8);
      }
    };
    slice();
  };

  /** 页面变了：等它停下来再量，旧的先留着用 */
  const remeasure = (delay = 160) => {
    survey = null;
    clearTimeout(sliceTimer);
    clearTimeout(measureTimer);
    if (!on || failed) {
      groups = null;
      return;
    }
    measureTimer = setTimeout(() => {
      if (!groups) {
        measureNow();
        wake();
      }
      measureAll();
    }, delay);
  };

  /* ---------- 画 ---------- */

  /** 画布跟着文档走，不跟着窗口走：滚动时影子和字永远对得上。只在快滚出去时挪一次 */
  const placeCanvas = (width, height, scale) => {
    const { innerHeight, scrollY } = window;
    const lowest = Math.max(0, box.offsetHeight - height);
    const near = scrollY < canvasTop + 24 || scrollY + innerHeight > canvasTop + height - 24;
    if (canvasTop < 0 || near || canvasTop > lowest) {
      const next = clamp(scrollY - MARGIN, 0, lowest);
      if (next !== canvasTop) {
        canvasTop = next;
        stale = true;
        canvas.style.transform = `translate3d(0, ${canvasTop}px, 0)`;
      }
    }
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    }
    if (map.width !== w || map.height !== h) {
      map.width = w;
      map.height = h;
      stale = true;
    }
  };

  /** x、y：灯在窗口里的位置；power：亮到几成；focus：屋里暗到几成 */
  const paint = ({ x, y, power, focus }) => {
    const lit = on && power > 0.002 && Boolean(light);
    box.classList.toggle('is-on', lit);
    if (!lit) return;
    const scale = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
    placeCanvas(document.documentElement.clientWidth, window.innerHeight + MARGIN * 2, scale);
    if (groups) {
      // 灯挂着时影子很淡，滚动中先不画吸住的侧栏，免得每一帧都要重画整张图
      const steady = scrolling && focus < 0.3;
      const key = reliefKey(groups, steady);
      if (stale || key !== drawnKey) {
        paintRelief(map.getContext('2d'), groups, canvasTop, scale, steady);
        light.setMap(map);
        drawnKey = key;
        stale = false;
      }
    }
    const top = window.scrollY - canvasTop;
    light.draw({
      lamp: { x, y: y + top, height: LAMP_HEIGHT },
      power,
      focus,
      relief: groups ? relief : 0,
      scale,
      from: top - 120,
      to: top + window.innerHeight + 120,
    });
  };

  /* ---------- 页面上发生的事 ---------- */

  const main = document.querySelector('.app-main');
  const mutations = new MutationObserver(() => remeasure());
  mutations.observe(main, { childList: true, subtree: true, characterData: true });
  const sizes = new ResizeObserver(() => remeasure());
  sizes.observe(main);
  const onMotionEnd = (e) => {
    if (e.target.closest?.('.app-main') && (e.propertyName === 'transform' || e.type === 'animationend')) remeasure(60);
  };
  const onScroll = () => {
    scrolling = true;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      scrolling = false;
      if (on) wake();
    }, 140);
  };
  const onResize = () => {
    canvasTop = -1;
    remeasure(200);
  };
  // 显卡被系统收走又还回来：重新搭一遍
  const onLost = (e) => {
    e.preventDefault();
    light = null;
    box.classList.remove('is-on');
  };
  const onRestored = () => {
    if (disposed) return;
    prepare();
    wake();
  };
  const listeners = [
    [document, 'transitionend', onMotionEnd],
    [document, 'animationend', onMotionEnd],
    [window, 'scroll', onScroll],
    [window, 'resize', onResize],
    [canvas, 'webglcontextlost', onLost],
    [canvas, 'webglcontextrestored', onRestored],
  ];
  listeners.forEach(([target, type, run]) => target.addEventListener(type, run, type === 'scroll' ? { passive: true } : undefined));

  return {
    /** 影子正在显出来或收回去 */
    get moving() {
      return relief !== reliefGoal;
    },

    /** 手刚碰到灯：趁还没动，先把要用的准备好 */
    warm() {
      prepare();
      if (!failed && !groups) measureNow();
    },

    /** 开灯、关灯。instant：一打开页面就是亮的 */
    turn(next, instant) {
      on = next;
      if (on) {
        this.warm();
        if (instant) relief = 1;
      }
      remeasure(700);
    },

    /** 换了页面：旧影子先收起来，等新页面排好 */
    leave() {
      groups = null;
      relief = 0;
      reliefGoal = 0;
      remeasure(420);
    },

    advance(dt) {
      relief = ease(relief, reliefGoal, 7, dt);
      if (Math.abs(relief - reliefGoal) < 0.004) relief = reliefGoal;
    },

    paint,

    dispose() {
      disposed = true;
      clearTimeout(measureTimer);
      clearTimeout(sliceTimer);
      clearTimeout(scrollTimer);
      mutations.disconnect();
      sizes.disconnect();
      listeners.forEach(([target, type, run]) => target.removeEventListener(type, run));
      light?.dispose();
    },
  };
}
