import { useEffect, useRef } from 'react';
import { createSky } from './scene';
import './SkyCanvas.css';

const calmQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 某一刻的武汉天空：画布加星名。
 * - moment：{ y, m, d, t }，北京时间；变了才重算大气
 * - onBodies：每次重算后告诉外面太阳、月亮的方向
 * - 顶上 66px 是导航，那里不写星名；带 data-over-sky 的面板底下也不写
 * - 滚出窗口或切到后台就停止绘制；画得慢的电脑自动降低清晰度，再慢就只在时刻变化时画
 * - 系统设了「减少动态效果」时，水和星星不动
 */
export default function SkyCanvas({ moment, named = true, maxRatio = 2, onBodies, onUnsupported }) {
  const canvasRef = useRef(null);
  const namesRef = useRef(null);
  const latest = useRef({});
  const drawRef = useRef(null);

  useEffect(() => {
    latest.current = { moment, onBodies, onUnsupported };
    drawRef.current?.();
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    let scene = null;
    try {
      scene = createSky(canvas);
    } catch (error) {
      console.warn(error);
    }
    if (!scene) {
      latest.current.onUnsupported?.();
      return undefined;
    }

    let ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
    let frame = 0;
    let last = 0;
    let visible = false;
    let still = calmQuery();
    let shown = '';
    let bodies = null;
    let pace = 16;
    let paced = 0;

    const placeNames = () => {
      const nodes = namesRef.current?.children;
      if (!nodes || !bodies) return;
      const box = canvas.getBoundingClientRect();
      const covers = [...canvas.parentElement.parentElement.querySelectorAll('[data-over-sky]')].map((el) => el.getBoundingClientRect());
      bodies.labels.forEach((item, i) => {
        const el = nodes[i];
        if (!el) return;
        const [x, y] = scene.project(item.direction);
        const left = box.left + x * box.width;
        const top = box.top + y * box.height;
        const covered = covers.some((r) => left > r.left - 64 && left < r.right + 4 && top > r.top - 12 && top < r.bottom + 12);
        const inside = item.seen && !covered && x > 0.02 && x < 0.94 && y * box.height > 66;
        el.classList.toggle('is-seen', inside);
        if (!inside) return;
        if (!el.textContent) el.textContent = item.name;
        el.style.transform = `translate(${(x * canvas.clientWidth).toFixed(1)}px, ${(y * canvas.clientHeight).toFixed(1)}px)`;
      });
    };

    const paint = (time) => {
      const { moment: at } = latest.current;
      const key = `${at.y}-${at.m}-${at.d}-${at.t.toFixed(4)}`;
      if (key !== shown) {
        shown = key;
        bodies = scene.setMoment(at);
        latest.current.onBodies?.(bodies);
        placeNames();
      }
      scene.draw(still ? 12 : (time / 1000) % 3600, ratio);
    };

    const resize = () => {
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      // 改尺寸会清空画面，当场补一帧，不闪
      paint(performance.now());
      placeNames();
    };

    const watchPace = (gap) => {
      if (gap > 400) return;
      pace = pace * 0.9 + gap * 0.1;
      paced += 1;
      if (paced < 40 || pace < 25) return;
      paced = 0;
      pace = 16;
      if (ratio > 1) {
        ratio = Math.max(1, ratio - 0.5);
        resize();
      } else {
        still = true;
      }
    };

    const tick = (time) => {
      frame = 0;
      if (last) watchPace(time - last);
      last = time;
      paint(time);
      if (visible && !still) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const wake = () => {
      if (!frame && visible) frame = requestAnimationFrame(tick);
    };
    drawRef.current = wake;

    resize();
    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    sight.observe(canvas);
    const lost = (event) => {
      event.preventDefault();
      latest.current.onUnsupported?.();
    };
    canvas.addEventListener('webglcontextlost', lost);

    return () => {
      drawRef.current = null;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      scene.dispose();
    };
  }, [maxRatio]);

  return (
    <>
      <canvas ref={canvasRef} className="atmos-canvas" aria-hidden="true" />
      {named && (
        <div className="atmos-names" ref={namesRef} aria-hidden="true">
          {Array.from({ length: 26 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      )}
    </>
  );
}
