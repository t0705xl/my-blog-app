import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ALTITUDES, CITY, skyPhase, solstice, sunAltitude, sunOf } from '../../utils/sun';
import { playTick } from '../../utils/sound';
import { beijingNow, clock, dateParts, dayLabel } from '../../utils/time';
import './index.css';

const TICKS = Array.from({ length: 25 }, (_, h) => h);

/** 连续平滑的大气光学光谱（无硬边色阶拼块） */
function dayGradient({ y, m, d }) {
  const bounds = ALTITUDES.map(sunOf(y, m, d));
  const [astroR, astroS] = bounds[0];
  const [nautR, nautS] = bounds[1];
  const [civilR, civilS] = bounds[2];
  const [rise, set] = bounds[3];
  const noon = (rise + set) / 2;
  const pct = (t) => `${((Math.max(0, Math.min(24, t)) / 24) * 100).toFixed(2)}%`;

  const stops = [
    `var(--n0) 0%`,
    `var(--n0) ${pct(astroR)}`,
    `var(--n1) ${pct(nautR)}`,
    `var(--n2) ${pct(civilR)}`,
    `var(--rim) ${pct(rise)}`,
    `var(--day) ${pct(rise + 0.9)}`,
    `var(--day-zenith) ${pct(noon)}`,
    `var(--day) ${pct(set - 0.9)}`,
    `var(--rim) ${pct(set)}`,
    `var(--n2) ${pct(civilS)}`,
    `var(--n1) ${pct(nautS)}`,
    `var(--n0) ${pct(astroS)}`,
    `var(--n0) 100%`,
  ];

  return {
    rise,
    set,
    background: `linear-gradient(90deg, ${stops.join(', ')})`,
  };
}

/**
 * 光学日晷标尺（SkyBand）：接在封面下沿，通栏一条。
 * - 平滑连续大气散射光谱 + 24 小时表盘精密刻度
 * - 悬停或拖动可拨动任意时刻，实时读出太阳高度角与大气时段，松手后弹回当前/写完时刻
 */
export default function SkyBand({ date }) {
  const rootRef = useRef(null);
  const lastStepRef = useRef(null);
  const [now, setNow] = useState(beijingNow);
  const [probe, setProbe] = useState(null);

  useEffect(() => {
    if (date) return undefined;
    const timer = setInterval(() => setNow(beijingNow()), 30000);
    return () => clearInterval(timer);
  }, [date]);

  const moment = (date && dateParts(date)) || now;
  const { rise, set, background } = dayGradient(moment);
  const activeHour = probe ?? moment.t;
  const alt = sunAltitude(moment.y, moment.m, moment.d, activeHour);
  const phase = skyPhase(alt, activeHour);

  const time = clock(activeHour);
  const altText = `${alt >= 0 ? '+' : ''}${alt.toFixed(1)}°`;
  const tag = probe !== null ? `${time} · ${phase} ${altText}` : date ? `${time} 写完` : `现在 ${time}`;
  const extra = date ? '' : solstice(moment.y, moment.m, moment.d);
  const place = date ? `${dayLabel(date)}，${CITY.name}` : `${CITY.name}今天${extra}`;

  // 标签按先后让位：先放当前/游标时刻，后面的撞上就让位
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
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
  }, [tag, place, rise, set, activeHour]);

  const updateProbe = (e) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const hour = ratio * 24;
    const quarter = Math.floor(hour * 4);
    if (lastStepRef.current !== null && lastStepRef.current !== quarter) {
      playTick();
    }
    lastStepRef.current = quarter;
    setProbe(hour);
  };

  return (
    <div
      ref={rootRef}
      className={`sky-band ${date ? '' : 'is-today'} ${probe !== null ? 'is-probing' : ''}`}
      role="img"
      aria-label={`${place}，${clock(rise)} 日出，${clock(set)} 日落，${tag}`}
      onPointerMove={(e) => {
        if (e.pointerType !== 'touch') updateProbe(e);
      }}
      onPointerLeave={() => {
        lastStepRef.current = null;
        setProbe(null);
      }}
    >
      <div className="sky-band-track" aria-hidden="true">
        <i className="sky-band-light" style={{ background }} />
        <div className="sky-band-ticks">
          {TICKS.map((h) => (
            <i
              key={h}
              className={h % 6 === 0 ? 'is-major' : h % 3 === 0 ? 'is-mid' : ''}
              style={{ left: `${(h / 24) * 100}%` }}
            />
          ))}
        </div>
        <i className="sky-band-pin" style={{ left: `${(rise / 24) * 100}%` }} />
        <i className="sky-band-pin" style={{ left: `${(set / 24) * 100}%` }} />
      </div>

      {/* 光学发丝游标 + 微暖光核 */}
      <i
        className="sky-band-knob"
        aria-hidden="true"
        style={{ left: `${((activeHour / 24) * 100).toFixed(2)}%` }}
      />

      <b className="num" data-at={activeHour / 24}>
        {tag}
      </b>
      <span data-at="0">
        {date && <span className="sky-band-extra">{dayLabel(date)}，</span>}
        {date ? CITY.name : `${CITY.name}今天`}
        {extra && <span className="sky-band-extra">{extra}</span>}
      </span>
      <span className="num" data-at={rise / 24}>
        日出 {clock(rise)}
      </span>
      <span className="num" data-at={set / 24}>
        日落 {clock(set)}
      </span>
    </div>
  );
}
