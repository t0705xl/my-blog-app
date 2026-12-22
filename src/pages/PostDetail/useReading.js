import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const SHORT_POST_WAIT = 8000;
const BAR_CLEARANCE = 104; // 底部阅读条占的高度：文末的灯升到它上方才算读完

/**
 * 阅读进度：从正文开头走到文末那盏灯。
 * 进度写进 CSS 变量 --progress，不触发重新渲染；当前小节变化时才更新 activeId。
 * 整篇一屏就放得下时，停够 8 秒才算读完。
 */
export function useReading({ contentRef, endRef, enabled, onFinish }) {
  const barRef = useRef(null);
  const lineRef = useRef(null);
  const finish = useRef(onFinish);
  const [activeId, setActiveId] = useState(null);

  useLayoutEffect(() => {
    finish.current = onFinish;
  });

  useEffect(() => {
    if (!enabled) return undefined;
    const openedAt = performance.now();
    let finished = false;

    const update = () => {
      const content = contentRef.current;
      const end = endRef.current;
      if (!content || !end) return;
      const { scrollY, innerHeight } = window;
      const from = content.getBoundingClientRect().top + scrollY - innerHeight * 0.6;
      const to = end.getBoundingClientRect().bottom + scrollY - innerHeight + BAR_CLEARANCE;
      const progress = to > from ? Math.min(1, Math.max(0, (scrollY - from) / (to - from))) : 1;
      const shown = scrollY < 10 && to > 0 ? 0 : progress;
      [barRef.current, lineRef.current].forEach((el) => el?.style.setProperty('--progress', shown.toFixed(4)));

      let current = null;
      content.querySelectorAll('h2[id], h3[id]').forEach((el) => {
        if (el.getBoundingClientRect().top < innerHeight * 0.35) current = el.id;
      });
      setActiveId(current);

      const settled = scrollY > 40 || performance.now() - openedAt > SHORT_POST_WAIT;
      if (progress >= 1 && settled && !finished) {
        finished = true;
        finish.current?.();
      }
    };

    update();
    const timer = setTimeout(update, SHORT_POST_WAIT + 200);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [enabled, contentRef, endRef]);

  return { barRef, lineRef, activeId };
}
