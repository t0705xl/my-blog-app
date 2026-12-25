import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALTITUDES, CITY, skyPhase, sunAltitude, sunOf } from '../../utils/sun';
import { moonName, whereIs } from '../../utils/sky';
import { playClick, playTick } from '../../utils/sound';
import { beijingNow, clock } from '../../utils/time';
import SkyCanvas from './SkyCanvas';
import './index.css';

const LAST = 23.98;
const DAY_SECONDS = 24; // 「看完一天」放多久
const HOURS_PER_WIDTH = 15; // 从左拖到右走多少小时，和太阳横穿画面的速度差不多

const clamp = (x) => Math.max(0, Math.min(LAST, x));
const ease = (x) => 1 - (1 - x) ** 3;

/** 不支持 WebGL2 时的底色：只按太阳高度分白天、晨昏和夜里 */
function plainSky(alt) {
  if (alt > 6) return 'linear-gradient(#3f6ea5, #c3d3de 78%, #51677a 79%, #2c3b4a)';
  if (alt > -8) return 'linear-gradient(#26375c, #d08a58 78%, #3b3f52 79%, #1a2133)';
  return 'linear-gradient(#0d1424, #1d2b47 78%, #121a2c 79%, #0b111e)';
}

/**
 * 今天的天空：站在武汉的湖边朝南看，左边是东，右边是西。
 * - 天色由阳光穿过大气逐段算出来，太阳、月亮、行星和星星都在那一刻真实的位置
 * - 拖动画面、拖滑块、按键盘左右键都能拨动时刻；也可以从日出前一直放到半夜
 */
export default function AtmosphericSky({ onClose }) {
  const [now] = useState(beijingNow);
  const [hour, setHour] = useState(now.t);
  const [dragging, setDragging] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [supported, setSupported] = useState(true);
  const [moon, setMoon] = useState(null);
  const lastQuarter = useRef(null);
  const drag = useRef(null);
  const move = useRef(0);

  const [rise, set] = useMemo(() => sunOf(now.y, now.m, now.d)(ALTITUDES[3]), [now]);
  const alt = sunAltitude(now.y, now.m, now.d, hour);
  const moment = useMemo(() => ({ y: now.y, m: now.m, d: now.d, t: hour }), [now, hour]);

  const stop = useCallback(() => {
    cancelAnimationFrame(move.current);
    setPlaying(false);
  }, []);
  useEffect(() => () => cancelAnimationFrame(move.current), []);

  /** 从一个时刻走到另一个时刻 */
  const travel = (from, to, seconds, curve, done) => {
    cancelAnimationFrame(move.current);
    let start = 0;
    const step = (time) => {
      start ||= time;
      const k = Math.min(1, (time - start) / 1000 / seconds);
      setHour(clamp(from + (to - from) * curve(k)));
      if (k < 1) move.current = requestAnimationFrame(step);
      else done?.();
    };
    move.current = requestAnimationFrame(step);
  };

  const goTo = (to) => {
    stop();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setHour(clamp(to));
    else travel(hour, to, 1.6, ease);
  };

  const play = () => {
    if (playing) {
      stop();
      return;
    }
    setPlaying(true);
    travel(rise - 1.4, LAST, DAY_SECONDS, (k) => k, () => setPlaying(false));
  };

  const scrub = (next) => {
    const t = clamp(next);
    const quarter = Math.floor(t * 4);
    if (lastQuarter.current !== null && lastQuarter.current !== quarter) playTick();
    lastQuarter.current = quarter;
    setHour(t);
  };

  const release = () => {
    drag.current = null;
    setDragging(false);
  };

  const onBodies = useCallback(({ sun, moon: body }) => {
    setMoon({ name: moonName(body, sun), percent: Math.round(body.fraction * 100), where: whereIs(body.direction) });
  }, []);

  return (
    <div
      className={`atmos-sky ${dragging ? 'is-dragging' : ''}`}
      style={supported ? undefined : { background: plainSky(alt) }}
      onPointerDown={(e) => {
        if (e.target.closest('.atmos-controls')) return;
        stop();
        drag.current = { x: e.clientX, hour };
        setDragging(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const width = e.currentTarget.clientWidth || 1;
        scrub(drag.current.hour + ((e.clientX - drag.current.x) / width) * HOURS_PER_WIDTH);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      {supported && <SkyCanvas moment={moment} onBodies={onBodies} onUnsupported={() => setSupported(false)} />}

      <div className="atmos-hud">
        <div className="atmos-readout" data-over-sky="">
          <span className="atmos-city">今天，在{CITY.name}朝南看</span>
          <strong className="atmos-clock num">
            {clock(hour)}
            <em>{skyPhase(alt, hour)}</em>
          </strong>
          <span className="atmos-metrics num">
            太阳{alt >= 0 ? '高' : '在地平线下'} {Math.abs(alt).toFixed(1)}°，{clock(rise)} 日出，{clock(set)} 日落
          </span>
          {moon && (
            <span className="atmos-metrics num">
              {moon.name}，亮面 {moon.percent}%，{moon.where}
            </span>
          )}
        </div>

        <div className="atmos-controls">
          <div className="atmos-presets">
            <button type="button" className="atmos-pill" aria-pressed={playing} onClick={() => { playClick(); play(); }}>
              {playing ? '停下' : '看完一天'}
            </button>
            {[
              ['日出', rise],
              ['正午', (rise + set) / 2],
              ['日落', set],
              ['此刻', now.t],
            ].map(([label, t]) => (
              <button
                key={label}
                type="button"
                className="atmos-pill"
                onClick={() => {
                  playClick();
                  goTo(t);
                }}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="atmos-pill is-primary"
              autoFocus
              onClick={() => {
                playClick();
                onClose?.();
              }}
            >
              返回<span className="hide-on-phone">平面图</span>
            </button>
          </div>

          <label className="atmos-slider-wrap">
            <span className="atmos-hint">拖动天空或滑块换时刻。按晴天、没有灯光来算</span>
            <input
              type="range"
              min="0"
              max={LAST}
              step="0.05"
              value={hour}
              aria-label="拨动今天的时刻"
              aria-valuetext={clock(hour)}
              onChange={(e) => {
                stop();
                scrub(Number(e.target.value));
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
}
