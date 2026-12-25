import { lazy, Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Tooltip } from 'antd';
import { ALTITUDES, CITY, solstice, sunOf } from '../../utils/sun';
import { playClick } from '../../utils/sound';
import { beijingNow, clock, dateParts, dayLabel, duration, sunPhrase } from '../../utils/time';
import { refreshGlass, skyLines } from '../LiquidGlass/glassTone';
import { placeMarks, placeMonths } from './layout';
import './index.css';

const YearRing = lazy(() => import('../YearRing'));
const AtmosphericSky = lazy(() => import('../AtmosphericSky'));

const RING_SHAPES = [
  ['flat', '摊平'],
  ['tube', '卷起一天'],
  ['ring', '卷成一年'],
];

const DAY = 864e5;
const MAX_MONTHS = 24;
const SUNRISE = ALTITUDES[3];
/** 全年最早的日出线停在离顶 66px 处，正好在导航下面 */
const DAWN_OFFSET = 66;

function buildYear(posts, now) {
  const first = posts
    .map((p) => dateParts(p.date))
    .filter(Boolean)
    .reduce((min, p) => Math.min(min, p.y * 12 + p.m - 1), now.y * 12 + now.m - 12);
  const from = Math.max(first, now.y * 12 + now.m - MAX_MONTHS);
  const start = Date.UTC(Math.floor(from / 12), from % 12, 1);
  const days = (Date.UTC(now.y, now.m, 1) - start) / DAY;

  const samples = [];
  let summer = null;
  for (let i = 0; i <= days; i += 1) {
    const date = new Date(start + i * DAY);
    const key = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    if (i % 3 === 0 || i === days) samples.push([i, sunOf(...key)]);
    if (i < days && solstice(...key) === '夏至') summer = { x: i + 0.5, light: sunOf(...key)(SUNRISE) };
  }

  const area = (altitude, inset = 0) => {
    const rise = samples.map(([i, sun]) => `${i} ${(sun(altitude)[0] + inset).toFixed(2)}`);
    const set = samples.map(([i, sun]) => `${i} ${(sun(altitude)[1] - inset).toFixed(2)}`).reverse();
    return `M${rise.join('L')}L${set.join('L')}z`;
  };

  const curve = (altitude, idx) =>
    `M${samples.map(([i, sun]) => `${i} ${sun(altitude)[idx].toFixed(2)}`).join('L')}`;

  const layers = [
    ['n1', area(ALTITUDES[0])],
    ['n2', area(ALTITUDES[1])],
    ['n3', area(ALTITUDES[2])],
    ['day', area(SUNRISE)],
  ];

  const months = [];
  for (let k = from; k <= now.y * 12 + now.m - 1; k += 1) {
    const y = Math.floor(k / 12);
    const m = (k % 12) + 1;
    months.push({ y, m, days: new Date(Date.UTC(y, m, 0)).getUTCDate() });
  }

  return {
    start,
    days,
    layers,
    riseLine: curve(SUNRISE, 0),
    setLine: curve(SUNRISE, 1),
    months,
    summer,
  };
}

function Mark({ x, light: [rise, set], title, times, today = false }) {
  return (
    <div
      className={`year-mark ${today ? 'is-today' : ''}`}
      style={{ left: x, '--t': rise.toFixed(3), height: `${((set - rise) / 24) * 100}%` }}
      data-fade-under=""
      aria-hidden="true"
    >
      <p>
        <b>{title}</b>
        <span>白天 {duration(set - rise)}</span>
      </p>
      {times && <small className="num">{clock(rise)} 日出</small>}
      {times && <small className="num">{clock(set)} 日落</small>}
    </div>
  );
}

/**
 * 一年天光图（天文等昼观测图）：
 * - 横轴是日期，纵轴是一天 24 小时，中间为平滑大气晨昏渐变与纤细日出日落等昼线
 * - 鼠标移入显示天文十字准星与实时日期/时刻读数
 * - 每篇文章是一颗星点，停在写完的那一刻；读过的亮起温润微光
 */
export default function YearMap({ posts, readIds, freshId, onOpen }) {
  const plotRef = useRef(null);
  const axisRef = useRef(null);
  const [now] = useState(beijingNow);
  const [startHour, setStartHour] = useState(1.6);
  const [cursor, setCursor] = useState(null);
  // 'map' 平面图、'ring' 三维年轮、'sky' 天穹
  const [view, setView] = useState('map');
  const [ringShape, setRingShape] = useState('ring');
  const [spinning, setSpinning] = useState(true);
  const [ringReady, setRingReady] = useState(() => typeof WebGL2RenderingContext !== 'undefined');
  const backToMap = () => {
    playClick();
    setView('map');
  };
  const year = useMemo(() => buildYear(posts, now), [posts, now]);

  useLayoutEffect(() => {
    const plot = plotRef.current;
    const arrange = () => {
      const { clientWidth: width, clientHeight: height } = plot;
      if (!width || !height) return;
      const from = Math.max(0, sunOf(2026, 6, 12)(SUNRISE)[0] - (DAWN_OFFSET / height) * 24);
      setStartHour(from);
      plot.style.setProperty('--from', from);
      const skyLine = (x) => {
        const i = Math.max(0, Math.min(year.days - 1, Math.floor((x / width) * year.days)));
        const d = new Date(year.start + i * DAY);
        return sunOf(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())(SUNRISE).map(
          (t) => ((t - from) / 24) * height
        );
      };
      skyLines.set(plot, skyLine);
      placeMonths(axisRef.current);
      placeMarks(plot, skyLine);
      refreshGlass();
    };
    arrange();
    const observer = new ResizeObserver(arrange);
    observer.observe(plot);
    document.fonts?.ready.then(arrange);
    return () => observer.disconnect();
  }, [year, startHour]);

  const left = (days) => `${((days / year.days) * 100).toFixed(2)}%`;
  const dayIndex = (p) => (Date.UTC(p.y, p.m - 1, p.d) - year.start) / DAY;
  const todayTerm = solstice(now.y, now.m, now.d);
  const dots = posts
    .map((post) => ({ post, p: dateParts(post.date) }))
    .filter(({ p }) => p && dayIndex(p) >= 0 && dayIndex(p) <= year.days)
    .sort((a, b) => dayIndex(a.p) - dayIndex(b.p));

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch') return;
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const d = new Date(year.start + Math.floor(rx * year.days) * DAY);
    const hour = (startHour + ry * 24) % 24;
    setCursor({
      x: `${(rx * 100).toFixed(2)}%`,
      y: `${(ry * 100).toFixed(2)}%`,
      label: `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 · ${clock(hour)}`,
      flipX: rx > 0.78,
      flipY: ry < 0.18,
    });
  };

  return (
    <section
      className={`year-map ${view === 'sky' ? 'is-sky' : ''}`}
      data-field="year"
      aria-label={`${CITY.name}一年里每天的日出日落，以及每篇文章写完的时刻`}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && view !== 'map') backToMap();
      }}
    >
      <div
        className="year-plot"
        ref={plotRef}
        inert={view !== 'map'}
        style={{ '--from': startHour }}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setCursor(null)}
      >
        <svg viewBox={`0 ${startHour.toFixed(3)} ${year.days} 24`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="year-day-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: 'var(--day)', stopOpacity: 0.96 }} />
              <stop offset="50%" style={{ stopColor: 'var(--day-zenith)', stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: 'var(--day)', stopOpacity: 0.96 }} />
            </linearGradient>
            <linearGradient id="year-twilight-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: 'var(--n2)' }} />
              <stop offset="50%" style={{ stopColor: 'var(--n3)' }} />
              <stop offset="100%" style={{ stopColor: 'var(--n2)' }} />
            </linearGradient>
          </defs>
          <rect width={year.days} height="30" style={{ fill: 'var(--n0)' }} />
          {year.layers.map(([color, d]) => (
            <path
              key={color}
              d={d}
              style={{
                fill:
                  color === 'day'
                    ? 'url(#year-day-grad)'
                    : color === 'n3'
                      ? 'url(#year-twilight-grad)'
                      : `var(--${color})`,
              }}
            />
          ))}
          {/* 精细经纬水平参考线（6:00 / 12:00 / 18:00） */}
          {[6, 12, 18].map((h) => (
            <line
              key={h}
              x1="0"
              x2={year.days}
              y1={h}
              y2={h}
              className="year-grid-line"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {/* 纤细日出日落等昼曲线 */}
          <path d={year.riseLine} className="year-horizon-curve" vectorEffect="non-scaling-stroke" />
          <path d={year.setLine} className="year-horizon-curve" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* 天文十字准星 */}
        {cursor && (
          <div className="year-crosshair" aria-hidden="true">
            <i className="year-cross-x" style={{ left: cursor.x }} />
            <i className="year-cross-y" style={{ top: cursor.y }} />
            <span
              className={`year-cross-readout num ${cursor.flipX ? 'is-left' : ''} ${cursor.flipY ? 'is-below' : ''}`}
              style={{ left: cursor.x, top: cursor.y }}
            >
              {cursor.label}
            </span>
          </div>
        )}

        <span className="year-noon" data-fade-under="" aria-hidden="true">
          中午<span className="hide-on-phone"> 12 点</span>
        </span>
        {year.summer && todayTerm !== '夏至' && (
          <Mark x={left(year.summer.x)} light={year.summer.light} title="夏至" times />
        )}
        <Mark
          x={left(dayIndex(now) + 0.5)}
          light={sunOf(now.y, now.m, now.d)(SUNRISE)}
          title={`今天${todayTerm}`}
          times={todayTerm === '夏至'}
          today
        />

        {dots.map(({ post, p }, i) => {
          const [rise, set] = sunOf(p.y, p.m, p.d)(SUNRISE);
          const read = readIds.includes(String(post.id));
          const when = `${dayLabel(post.date)} ${clock(p.t)} 写完`;
          const classes = [
            'year-dot',
            (p.t < rise || p.t > set) && 'is-night',
            read && 'is-on',
            freshId === String(post.id) && 'is-fresh',
          ];
          return (
            <Tooltip
              key={post.id}
              title={
                <>
                  <b>{post.title}</b>
                  <br />
                  {when}，{sunPhrase(post.date)}
                </>
              }
            >
              <button
                type="button"
                className={classes.filter(Boolean).join(' ')}
                style={{ left: left(dayIndex(p) + p.t / 24), '--t': (p.t < startHour ? p.t + 24 : p.t).toFixed(3), '--i': i }}
                onClick={() => onOpen(post.id)}
                aria-label={`${post.title}，${when}${read ? '，读过' : ''}`}
              />
            </Tooltip>
          );
        })}
      </div>

      <div className="year-months num" ref={axisRef} aria-hidden="true">
        {year.months.map(({ y, m, days }, i) => (
          <span key={`${y}-${m}`} data-month={m} style={{ flex: days }}>
            {(i === 0 || m === 1) && <em>{y}</em>}
            {m}
            <span className="hide-on-phone"> 月</span>
          </span>
        ))}
      </div>

      {view === 'map' && (
        <div className="year-views" data-fade-under="">
          {ringReady && (
            <button
              type="button"
              className="year-sky-toggle"
              onClick={() => {
                playClick();
                setRingShape('ring');
                setView('ring');
              }}
            >
              卷成年轮
            </button>
          )}
          <button
            type="button"
            className="year-sky-toggle"
            onClick={() => {
              playClick();
              setView('sky');
            }}
          >
            看今天的天空
          </button>
        </div>
      )}

      {view === 'ring' && (
        <div className="year-ring-view">
          <Suspense fallback={null}>
            <YearRing
              posts={posts}
              readIds={readIds}
              onOpen={onOpen}
              shape={ringShape}
              spinning={spinning}
              onUnsupported={() => {
                setRingReady(false);
                setView('map');
              }}
            />
          </Suspense>
          <div className="year-ring-controls">
            <div role="group" aria-label="卷曲程度">
              {RING_SHAPES.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className="atmos-pill"
                  aria-pressed={ringShape === key}
                  onClick={() => {
                    playClick();
                    setRingShape(key);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div>
              <button type="button" className="atmos-pill" aria-pressed={!spinning} onClick={() => setSpinning((v) => !v)}>
                {spinning ? '停住' : '继续转'}
              </button>
              <button type="button" className="atmos-pill is-primary" autoFocus onClick={backToMap}>
                返回<span className="hide-on-phone">平面图</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {view === 'sky' && (
        <Suspense fallback={null}>
          <AtmosphericSky onClose={backToMap} />
        </Suspense>
      )}
    </section>
  );
}
