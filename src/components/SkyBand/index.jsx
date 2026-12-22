import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ALTITUDES, CITY, solstice, sunOf } from '../../utils/sun';
import { beijingNow, clock, dateParts, dayLabel } from '../../utils/time';
import './index.css';

/** 一条就是一天 24 小时，颜色分界是当天真实的晨昏时刻 */
function dayGradient({ y, m, d }) {
  const bounds = ALTITUDES.map(sunOf(y, m, d));
  const [rise, set] = bounds[3];
  const stops = [];
  let from = 0;
  bounds.forEach(([start], i) => {
    stops.push([`n${i}`, from, start]);
    from = start;
  });
  stops.push(['rim', rise, rise + 0.16], ['day', rise + 0.16, set - 0.16], ['rim', set - 0.16, set]);
  from = set;
  for (let i = 3; i >= 0; i -= 1) {
    const end = i ? bounds[i - 1][1] : 24;
    stops.push([`n${i}`, from, end]);
    from = end;
  }
  const pct = (t) => `${((t / 24) * 100).toFixed(2)}%`;
  return {
    rise,
    set,
    background: `linear-gradient(90deg, ${stops.map(([c, a, b]) => `var(--${c}) ${pct(a)} ${pct(b)}`).join(', ')})`,
  };
}

/**
 * 天光带：接在封面下沿，通栏一条。
 * 不传 date：今天，灯停在现在；传 date：文章写完的那一天，灯停在写完的时刻。
 */
export default function SkyBand({ date }) {
  const rootRef = useRef(null);
  const [now, setNow] = useState(beijingNow);

  useEffect(() => {
    if (date) return undefined;
    const timer = setInterval(() => setNow(beijingNow()), 30000);
    return () => clearInterval(timer);
  }, [date]);

  const moment = (date && dateParts(date)) || now;
  const { rise, set, background } = dayGradient(moment);
  const time = clock(moment.t);
  const tag = date ? `${time} 写完` : `现在 ${time}`;
  const extra = date ? '' : solstice(moment.y, moment.m, moment.d);
  const place = date ? `${dayLabel(date)}，${CITY.name}` : `${CITY.name}今天${extra}`;

  // 标签按先后让位：先放当前时刻，后面的撞上就不显示
  useLayoutEffect(() => {
    const root = rootRef.current;
    const arrange = () => {
      const width = root.clientWidth;
      const gutter = Math.max(18, (width - 1120) / 2);
      const placed = [];
      root.querySelectorAll('[data-at]').forEach((el) => {
        const w = el.offsetWidth;
        const x = Math.max(gutter, Math.min(width - gutter - w, Number(el.dataset.at) * width - w / 2));
        const clash = placed.some(([a, b]) => x < b + 14 && x + w > a - 14);
        el.style.left = `${x}px`;
        el.style.visibility = clash ? 'hidden' : '';
        if (!clash) placed.push([x, x + w]);
      });
    };
    arrange();
    const observer = new ResizeObserver(arrange);
    observer.observe(root);
    document.fonts?.ready.then(arrange);
    return () => observer.disconnect();
  }, [tag, place, rise, set]);

  return (
    <div
      ref={rootRef}
      className={`sky-band ${date ? '' : 'is-today'}`}
      role="img"
      aria-label={`${place}，${clock(rise)} 日出，${clock(set)} 日落，${tag}`}
    >
      <i className="sky-band-light" style={{ background }} />
      <i className="sky-band-knob" style={{ left: `${((moment.t / 24) * 100).toFixed(2)}%` }} />
      <b data-at={moment.t / 24}>{tag}</b>
      <span data-at="0">
        {date && <span className="sky-band-extra">{dayLabel(date)}，</span>}
        {date ? CITY.name : `${CITY.name}今天`}
        {extra && <span className="sky-band-extra">{extra}</span>}
      </span>
      <span data-at={rise / 24}>日出 {clock(rise)}</span>
      <span data-at={set / 24}>日落 {clock(set)}</span>
    </div>
  );
}
