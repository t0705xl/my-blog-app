import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const DRAG_THRESHOLD = 6;
const FOLLOW = 11; // 目标值的缓起快慢（1/秒），让每次切换从静止慢慢动起来
const OMEGA = 9.5; // 弹簧的固有频率（1/秒），临界阻尼，不会来回晃

const wrap = (n, count) => ((n % count) + count) % count;

/**
 * 首尾相接的轮播。位置是一个连续的数：1.5 表示第二、三张各露一半，可以一直往前走不用倒带。
 * 每一帧按弹簧推进位置，只改 transform，所以随时能被打断：正在滑的时候可以抓住、点别的、换方向。
 * onFrame(position) 每一帧调用，让外面的选中块、玻璃跟着走。
 */
export function useCarousel({ count, onFrame }) {
  const stageRef = useRef(null);
  const motion = useRef({ x: 0, v: 0, goal: 0, target: 0, frame: 0, last: 0, held: false });
  const frameCallback = useRef(onFrame);
  const [active, setActive] = useState(0);
  const [dragging, setDragging] = useState(false);

  useLayoutEffect(() => {
    frameCallback.current = onFrame;
  });

  const draw = useCallback(() => {
    const { x } = motion.current;
    [...(stageRef.current?.children || [])].forEach((slide, i) => {
      let offset = wrap(i - x, count);
      if (offset > count / 2) offset -= count;
      const near = Math.abs(offset);
      const visible = near < 0.9995 || count === 1;
      slide.style.visibility = visible ? '' : 'hidden';
      if (!visible) return;
      slide.style.transform = `translate3d(${(offset * 100).toFixed(3)}%, 0, 0)`;
      slide.style.setProperty('--away', offset.toFixed(4));
      slide.style.setProperty('--near', Math.max(0, 1 - near * 1.35).toFixed(3));
    });
    frameCallback.current?.(wrap(x, count));
  }, [count]);

  const step = useCallback(
    function tick(time) {
      const m = motion.current;
      const dt = Math.min(1 / 30, Math.max(0.001, (time - m.last) / 1000));
      m.last = time;
      m.frame = 0;
      if (m.held) return;
      // 小步积分，掉帧时也不会冲过头
      const parts = Math.ceil(dt / 0.006);
      const h = dt / parts;
      for (let i = 0; i < parts; i += 1) {
        m.goal += (m.target - m.goal) * (1 - Math.exp(-FOLLOW * h));
        m.v += (OMEGA * OMEGA * (m.goal - m.x) - 2 * OMEGA * m.v) * h;
        m.x += m.v * h;
      }
      if (Math.abs(m.target - m.x) < 0.0004 && Math.abs(m.v) < 0.004) {
        m.x = wrap(m.target, count);
        m.target = m.x;
        m.goal = m.x;
        m.v = 0;
        draw();
        return;
      }
      draw();
      m.frame = requestAnimationFrame(tick);
    },
    [count, draw]
  );

  const run = useCallback(() => {
    const m = motion.current;
    if (m.frame) return;
    m.last = performance.now();
    m.frame = requestAnimationFrame(step);
  }, [step]);

  /** 走到某个位置（可以超出 0…count，会自动首尾相接） */
  const travel = useCallback(
    (target) => {
      const m = motion.current;
      m.held = false;
      m.target = target;
      setActive(wrap(target, count));
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        m.x = wrap(target, count);
        m.goal = m.x;
        m.target = m.x;
        m.v = 0;
        draw();
        return;
      }
      run();
    },
    [count, draw, run]
  );

  const next = useCallback(() => travel(Math.round(motion.current.target) + 1), [travel]);
  const previous = useCallback(() => travel(Math.round(motion.current.target) - 1), [travel]);

  /** 去第 i 张，走最近的方向 */
  const goTo = useCallback(
    (i) => {
      const from = Math.round(motion.current.target);
      let delta = wrap(i - from, count);
      if (delta > count / 2) delta -= count;
      travel(from + delta);
    },
    [count, travel]
  );

  /** 直接放到某个位置，由手指或选中块控制 */
  const hold = useCallback(
    (x) => {
      const m = motion.current;
      m.held = true;
      m.x = x;
      m.goal = x;
      m.target = x;
      m.v = 0;
      draw();
    },
    [draw]
  );

  useLayoutEffect(() => {
    draw();
    const m = motion.current;
    return () => {
      cancelAnimationFrame(m.frame);
      m.frame = 0;
    };
  }, [draw]);

  // 按住封面左右拖；触控板横滑也算
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || count < 2) return undefined;
    let start = null;
    let moved = false;
    let trail = [];
    let wheelTimer = 0;

    const release = (speed) => {
      setDragging(false);
      const m = motion.current;
      const from = start?.origin ?? Math.round(m.x);
      const landing = m.x + speed * 0.16;
      const target = Math.max(from - 1, Math.min(from + 1, Math.round(landing)));
      m.v = speed;
      travel(target);
    };

    const down = (e) => {
      if (e.button || e.target.closest('button, a')) return;
      moved = false;
      start = { x: e.clientX, id: e.pointerId, at: motion.current.x, origin: Math.round(motion.current.x) };
      trail = [[performance.now(), e.clientX]];
    };
    const move = (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      if (!moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD) return;
        moved = true;
        start.x = e.clientX;
        start.at = motion.current.x;
        stage.setPointerCapture(e.pointerId);
        setDragging(true);
        return;
      }
      const now = performance.now();
      trail.push([now, e.clientX]);
      trail = trail.filter(([t]) => now - t < 90);
      hold(start.at - dx / stage.clientWidth);
    };
    const up = () => {
      if (!start) return;
      if (moved) {
        const [t0, x0] = trail[0];
        const [t1, x1] = trail[trail.length - 1];
        const fresh = performance.now() - t1 < 80;
        release(fresh && t1 > t0 ? (-(x1 - x0) / (t1 - t0) / stage.clientWidth) * 1000 : 0);
      }
      start = null;
      moved = false;
    };
    const wheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !e.deltaX) return;
      e.preventDefault();
      const m = motion.current;
      if (!wheelTimer) start = { origin: Math.round(m.x) };
      const x = m.x + e.deltaX / stage.clientWidth;
      hold(Math.max(start.origin - 1, Math.min(start.origin + 1, x)));
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        wheelTimer = 0;
        const lean = m.x - start.origin;
        travel(start.origin + (Math.abs(lean) > 0.18 ? Math.sign(lean) : 0));
        start = null;
      }, 90);
    };

    stage.addEventListener('pointerdown', down);
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', wheel, { passive: false });
    return () => {
      clearTimeout(wheelTimer);
      stage.removeEventListener('pointerdown', down);
      stage.removeEventListener('pointermove', move);
      stage.removeEventListener('pointerup', up);
      stage.removeEventListener('pointercancel', up);
      stage.removeEventListener('wheel', wheel);
    };
  }, [count, hold, travel]);

  return { stageRef, active, dragging, next, previous, goTo, hold };
}
