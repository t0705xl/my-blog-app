import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const DRAG_THRESHOLD = 7;

/**
 * 玻璃分段控件里的选中块：点选时滑过去；按住可以拖，松手落到最近的一格。
 * 控件里的每一格要带 data-seg。
 *
 * - active：当前格的序号，-1 表示没有选中
 * - onPick(index)：拖动松手后选中某一格
 * - onDrag(position)：拖动过程中的位置，1.5 表示在第二、三格正中（轮播用它跟手）
 * - live：选中块由外部逐帧驱动，不要自带过渡
 * 返回 { rootRef, lensRef, moveTo }，moveTo(1.5) 可直接摆放选中块。
 */
export function useGlassLens({ active, onPick, onDrag, onDragStart, live = false }) {
  const rootRef = useRef(null);
  const lensRef = useRef(null);
  const latest = useRef({});
  const dragging = useRef(false);

  useLayoutEffect(() => {
    latest.current = { active, onPick, onDrag, onDragStart, live };
  });

  const cells = () => [...rootRef.current.querySelectorAll('[data-seg]')];

  const setLens = (x, width) => {
    lensRef.current.style.width = `${width}px`;
    lensRef.current.style.transform = `translateX(${x}px)`;
  };

  const place = useCallback(() => {
    if (!rootRef.current || !lensRef.current || dragging.current) return;
    const cell = cells()[latest.current.active];
    lensRef.current.classList.toggle('is-off', !cell);
    if (cell?.offsetWidth) setLens(cell.offsetLeft, cell.offsetWidth);
  }, []);

  const moveTo = useCallback((position) => {
    if (!rootRef.current || dragging.current) return;
    const list = cells();
    const i = Math.max(0, Math.min(list.length - 1, Math.floor(position)));
    const a = list[i];
    const b = list[Math.min(list.length - 1, i + 1)];
    if (a) setLens(a.offsetLeft + (b.offsetLeft - a.offsetLeft) * (position - i), a.offsetWidth);
  }, []);

  useLayoutEffect(() => {
    if (!latest.current.live) place();
  }, [active, place]);

  useEffect(() => {
    const root = rootRef.current;
    const lens = lensRef.current;
    if (!root || !lens) return undefined;

    let start = null;
    let justDragged = false;
    let center = 0;

    // 第一次摆放不要动画
    const settle = requestAnimationFrame(() =>
      requestAnimationFrame(() => !latest.current.live && lens.classList.remove('is-live'))
    );
    const observer = new ResizeObserver(place);
    observer.observe(root);

    const down = (e) => {
      justDragged = false;
      if (e.button || !e.target.closest('[data-seg]')) return;
      start = { x: e.clientX, id: e.pointerId };
    };

    const move = (e) => {
      if (!start || e.pointerId !== start.id) return;
      if (!dragging.current) {
        if (Math.abs(e.clientX - start.x) < DRAG_THRESHOLD) return;
        dragging.current = true;
        root.setPointerCapture(e.pointerId);
        lens.classList.remove('is-off');
        lens.classList.add('is-live', 'is-lifted');
        latest.current.onDragStart?.();
      }
      const list = cells();
      const width = list[0].offsetWidth;
      const first = list[0].offsetLeft;
      const last = list[list.length - 1].offsetLeft;
      const x = Math.min(last, Math.max(first, e.clientX - root.getBoundingClientRect().left - width / 2));
      center = x + width / 2;
      setLens(x, width);
      latest.current.onDrag?.(((x - first) / (last - first || 1)) * (list.length - 1));
    };

    const up = (e) => {
      if (!start) return;
      start = null;
      if (!dragging.current) return;
      dragging.current = false;
      justDragged = true;
      lens.classList.remove('is-lifted');
      if (!latest.current.live) lens.classList.remove('is-live');
      const gap = (c) => Math.abs(c.offsetLeft + c.offsetWidth / 2 - center);
      const list = cells();
      const nearest = list.reduce((best, c, i) => (gap(c) < gap(list[best]) ? i : best), 0);
      if (e.type === 'pointercancel') {
        latest.current.onPick?.(latest.current.active);
        place();
        return;
      }
      if (!latest.current.live) setLens(list[nearest].offsetLeft, list[nearest].offsetWidth);
      latest.current.onPick?.(nearest);
      // 如果没有真的切过去（例如被拦到登录页），选中块自己回到原处
      setTimeout(() => !latest.current.live && place(), 420);
    };

    // 拖完松手时浏览器还会补一个点击，吃掉它
    const click = (e) => {
      if (!justDragged || !e.isTrusted) return;
      justDragged = false;
      e.preventDefault();
      e.stopPropagation();
    };

    root.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    root.addEventListener('click', click, true);
    return () => {
      cancelAnimationFrame(settle);
      observer.disconnect();
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
      root.removeEventListener('click', click, true);
    };
  }, [place]);

  return { rootRef, lensRef, moveTo };
}
