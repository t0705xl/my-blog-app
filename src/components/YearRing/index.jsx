import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { solstice, sunTrack } from '../../utils/sun';
import { beijingNow, clock, dateParts, dayLabel, sunPhrase } from '../../utils/time';
import { isHidden, makeView, RELIEF, warp } from './geometry';
import { createScene } from './scene';
import './index.css';

const DAY = 864e5;
const TURN = Math.PI * 2;
const STEM = 0.11; // 灯杆高度
const IDLE_SPEED = 0.1; // 自己转的速度，弧度每秒，约一分钟一圈
const REST = { yaw: 0.35, pitch: 0.62 };
const SUNRISE_SINE = Math.sin((-0.833 * Math.PI) / 180);

const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
/** 和帧率无关的趋近：每秒走掉剩余距离的 1 - e^-rate */
const approach = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 某天某时在图上的位置，以及那里的地面有多高 */
function placeOn(year, days, { m, d, t }) {
  // 往年 2 月 29 日的文章放到平年里，落在 3 月 1 日
  const u = ((Date.UTC(year, m - 1, d) - Date.UTC(year, 0, 1)) / DAY + 0.5) / days;
  const { a, b, noon } = sunTrack(year, m, d);
  const sine = a + b * Math.cos(((t - noon) * Math.PI) / 12);
  return { u, v: t / 24, base: RELIEF * sine, day: sine > SUNRISE_SINE ? 1 : 0 };
}

/** 一年的骨架：天数、月界，以及要写字的地方（此刻、二至、月份） */
function buildYear(now) {
  const start = Date.UTC(now.y, 0, 1);
  const days = (Date.UTC(now.y + 1, 0, 1) - start) / DAY;
  const months = Array.from({ length: 13 }, (_, i) => (Date.UTC(now.y, i, 1) - start) / DAY / days);

  const marks = [{ key: 'now', kind: 'is-now', text: `此刻 ${clock(now.t)}`, ...placeOn(now.y, days, now) }];
  for (const [m, name] of [
    [6, '夏至'],
    [12, '冬至'],
  ]) {
    for (let d = 19; d <= 24; d += 1) {
      const nearToday = m === now.m && Math.abs(d - now.d) < 10;
      if (solstice(now.y, m, d) === name && !nearToday) {
        marks.push({ key: name, kind: '', text: name, ...placeOn(now.y, days, { m, d, t: 7.4 }) });
      }
    }
  }
  for (let m = 1; m <= 12; m += 1) {
    marks.push({ key: m, kind: 'is-month', text: `${m} 月`, ...placeOn(now.y, days, { m, d: 15, t: 9.8 }) });
  }
  return { days, months, marks };
}

/**
 * 光之年轮：一年和一天都是首尾相接的，把「日期 × 时刻」的平面图卷两次，就成了一个环。
 * 绕大圈走一周是一年，绕管子走一周是一天；外侧是白天，内侧是夜里，灯是写完的文章。
 *
 * - shape：'flat' 平面、'tube' 卷起一天、'ring' 再卷起一年
 * - scrollRef：给了就由这个元素滚进窗口的程度来卷，shape 不起作用
 * - 可以拖着转，松手有惯性；灯是真正的按钮，键盘走到哪盏，环就转到哪盏
 * - 滚出窗口就停止绘制；画得慢的电脑自动降低清晰度，再慢就不自己转
 */
export default function YearRing({
  posts,
  readIds,
  onOpen,
  shape = 'ring',
  scrollRef = null,
  spinning = true,
  onUnsupported,
}) {
  const boxRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const sceneRef = useRef(null);
  const [now] = useState(beijingNow);
  const [generation, setGeneration] = useState(0);
  const year = useMemo(() => buildYear(now), [now]);

  const lamps = useMemo(
    () =>
      posts
        .map((post) => ({ post, p: dateParts(post.date) }))
        .filter(({ p }) => p)
        .map(({ post, p }) => {
          const at = placeOn(now.y, year.days, p);
          return { ...at, post, lift: at.base + STEM, lit: readIds.includes(String(post.id)) ? 1 : 0 };
        })
        .sort((a, b) => a.u - b.u),
    [posts, readIds, now, year]
  );

  // 每一帧都要读写、又不该引起重新渲染的状态
  const motion = useRef({
    curl: null, // [卷起一天, 卷起一年]
    yaw: 0,
    pitch: 0,
    sway: 0, // 平面和筒状时左右晃一晃，松手回正
    spin: 0,
    turnTo: null,
    held: false,
    drag: null,
    dirty: true,
    weak: false,
  });
  const latest = useRef({});
  useEffect(() => {
    latest.current = { lamps, shape, spinning, scrollRef, onUnsupported, marks: year.marks };
    motion.current.dirty = true;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const m = motion.current;
    let scene = null;
    try {
      scene = createScene(canvas, { year: now.y, days: year.days, months: year.months, now: year.marks[0].u });
    } catch (error) {
      console.warn(error);
    }
    if (!scene) {
      latest.current.onUnsupported?.();
      return undefined;
    }
    sceneRef.current = scene;
    scene.setLamps(latest.current.lamps);

    let frame = 0;
    let last = 0;
    let visible = false;
    let ratio = Math.min(window.devicePixelRatio || 1, 2);
    let pace = 16;
    let paced = 0;

    /** 现在应该卷到什么程度 */
    const goals = (calm) => {
      const { shape: want, scrollRef: scroller } = latest.current;
      if (!scroller) return [want === 'flat' ? 0 : 1, want === 'ring' ? 1 : 0];
      const area = scroller.current?.getBoundingClientRect();
      if (!area || calm) return [1, 1];
      const seen = (window.innerHeight - area.top) / area.height;
      return [ease((seen - 0.3) / 0.4), ease((seen - 0.48) / 0.48)];
    };

    /** 往前推进 dt 秒，返回画面有没有变 */
    const step = (dt, calm) => {
      const goal = goals(calm);
      const byScroll = Boolean(latest.current.scrollRef);
      let moving = Boolean(m.drag);
      if (!m.curl) {
        m.curl = calm || byScroll ? goal : [0, 0];
        moving = true;
      }

      const [hours, days] = m.curl;
      goal.forEach((target, i) => {
        const from = m.curl[i];
        if (from === target) return;
        moving = true;
        // 按按钮时先卷一天、再卷一年，摊开时反过来；跟着滚动时由滚动位置决定先后
        const waiting = !byScroll && (i ? target > days && hours < 0.6 : target < hours && days > 0.4);
        if (calm) m.curl[i] = target;
        else if (!waiting) {
          const next = approach(from, target, byScroll ? 11 : 3.4, dt);
          m.curl[i] = Math.abs(next - target) < 5e-4 ? target : next;
        }
      });

      if (m.drag) return true;

      if (m.turnTo !== null) {
        const gap = ((((m.turnTo - m.yaw) % TURN) + TURN * 1.5) % TURN) - TURN / 2;
        m.yaw = calm ? m.yaw + gap : approach(m.yaw, m.yaw + gap, 6, dt);
        m.spin = 0;
        if (Math.abs(gap) < 0.002) m.turnTo = null;
        moving = true;
      } else {
        const idle = latest.current.spinning && !m.held && !calm && !m.weak ? IDLE_SPEED * m.curl[1] : 0;
        m.spin = approach(m.spin, idle, 2.4, dt);
        if (Math.abs(m.spin) > 1e-3) {
          m.yaw += m.spin * dt;
          moving = true;
        }
      }
      if (Math.abs(m.sway) > 1e-3) {
        m.sway = calm ? 0 : approach(m.sway, 0, 3, dt);
        moving = true;
      }
      // 筒可以整个滚过去看夜里，环只在一定范围里俯仰
      const level = m.curl[1] > 0.4 ? clamp(m.pitch, -0.5, 0.75) : m.curl[0] < 0.4 ? clamp(m.pitch, -0.7, 0.7) : m.pitch;
      if (Math.abs(level - m.pitch) > 1e-3) {
        m.pitch = calm ? level : approach(m.pitch, level, 4, dt);
        moving = true;
      }
      return moving;
    };

    /** 把按钮和文字放到画面里对应的位置 */
    const place = (view) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const nodes = overlayRef.current?.children || [];
      const { lamps: lampList, marks } = latest.current;
      [...lampList, ...marks].forEach((item, i) => {
        const el = nodes[i];
        if (!el) return;
        const spot = warp(item.u, item.v, item.lift ?? item.base, m.curl);
        const [x, y] = view.project(spot.pos);
        el.style.transform = `translate(${(x * width).toFixed(1)}px, ${(y * height).toFixed(1)}px)`;
        el.style.setProperty('--side', clamp(x, 0, 1).toFixed(3));
        el.classList.toggle('is-behind', isHidden(spot, view.eye, m.curl, item.kind === 'is-month' ? 0.3 : 0));
        el.classList.toggle('is-high', y * height < 104);
      });
    };

    const paint = () => {
      const turned = m.curl[1];
      const view = makeView({
        yaw: (REST.yaw + m.yaw) * turned + m.sway * (1 - turned),
        pitch: mix(0.3 * m.curl[0], REST.pitch, turned) + m.pitch,
        curl: m.curl,
        aspect: canvas.clientWidth / Math.max(1, canvas.clientHeight),
      });
      scene.draw(view, m.curl, ratio);
      place(view);
    };

    const resize = () => {
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      // 改尺寸会清空画面，当场补一帧，不闪
      if (m.curl) paint();
    };

    /** 连续一段时间低于 40 帧就降清晰度；降到底还慢，就不自己转了 */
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
        m.weak = true;
      }
    };

    const tick = (time) => {
      const gap = last ? time - last : 16;
      last = time;
      const moving = step(Math.min(0.1, gap / 1000), prefersCalm());
      if (moving || m.dirty) {
        m.dirty = false;
        paint();
        if (moving) watchPace(gap);
      }
      frame = visible ? requestAnimationFrame(tick) : 0;
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    resize();

    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = 0;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    sight.observe(canvas);

    // 显卡重置时浏览器会收回画布，还回来以后重建
    const lost = (e) => {
      e.preventDefault();
      visible = false;
    };
    const restored = () => setGeneration((g) => g + 1);
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      scene.dispose();
      sceneRef.current = null;
    };
  }, [now, year, generation]);

  useEffect(() => {
    sceneRef.current?.setLamps(lamps);
    motion.current.dirty = true;
  }, [lamps]);

  const onPointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('.ring-lamp')) return;
    const m = motion.current;
    m.drag = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    m.turnTo = null;
    m.spin = 0;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.currentTarget.classList.add('is-dragging');
  };

  const onPointerMove = (e) => {
    const m = motion.current;
    if (!m.drag) return;
    const dx = e.clientX - m.drag.x;
    const dy = e.clientY - m.drag.y;
    const dt = Math.max(1, e.timeStamp - m.drag.at) / 1000;
    const turned = m.curl?.[1] ?? 1;
    m.yaw += dx * 0.0062;
    m.sway = clamp(m.sway + dx * 0.003, -0.9, 0.9);
    m.pitch = turned > 0.4 ? clamp(m.pitch + dy * 0.0045, -0.5, 0.75) : m.pitch + dy * 0.008;
    m.spin = clamp(mix(m.spin, (dx * 0.0062) / dt, 0.5), -4, 4);
    m.drag = { x: e.clientX, y: e.clientY, at: e.timeStamp };
  };

  const onPointerEnd = (e) => {
    const m = motion.current;
    if (!m.drag) return;
    // 停住再松手，就不甩出去
    if (e.timeStamp - m.drag.at > 80) m.spin = 0;
    m.drag = null;
    e.currentTarget.classList.remove('is-dragging');
  };

  const hold = useCallback((held) => {
    motion.current.held = held;
    if (held) motion.current.spin = 0;
  }, []);

  /** 键盘走到这盏灯：白天的灯在外侧，转到正面；夜里的灯在内侧，转到对面才看得见 */
  const bringToView = ({ u, v }) => {
    const inner = Math.abs(v - 0.5) > 0.3 ? Math.PI : 0;
    motion.current.turnTo = inner - (u - 0.5) * TURN - REST.yaw;
  };

  return (
    <div
      className="year-ring"
      ref={boxRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      <div className="ring-overlay" ref={overlayRef}>
        {lamps.map((lamp) => {
          const { post, lit } = lamp;
          const when = `${dayLabel(post.date)} ${clock(dateParts(post.date).t)} 写完`;
          return (
            <button
              key={post.id}
              type="button"
              className="ring-lamp"
              aria-label={`${post.title}，${when}${lit ? '，读过' : ''}`}
              onClick={() => onOpen(post.id)}
              onPointerEnter={() => hold(true)}
              onPointerLeave={() => hold(false)}
              onFocus={(e) => {
                if (!e.currentTarget.matches(':focus-visible')) return;
                hold(true);
                bringToView(lamp);
              }}
              onBlur={() => hold(false)}
            >
              <span className="ring-label" aria-hidden="true">
                <b>{post.title}</b>
                {when}，{sunPhrase(post.date)}
              </span>
            </button>
          );
        })}
        {year.marks.map((mark) => (
          <span key={mark.key} className={`ring-mark num ${mark.kind}`} aria-hidden="true">
            <b>{mark.text}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
