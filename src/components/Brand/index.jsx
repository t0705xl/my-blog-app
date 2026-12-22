import { DIGITS, LOGO_BODY, LOGO_LAMP, LOGO_SHI } from './glyphs';
import './index.css';

/** 字标「拾光」：「光」画成一个头顶着灯的人，深色下灯会亮 */
export function Wordmark({ height = 21, className = '' }) {
  return (
    <svg className={`brand-glyph ${className}`.trim()} viewBox="0 0 207 100" height={height} aria-hidden="true">
      <path d={LOGO_SHI} />
      <g transform="translate(107 0)">
        <path d={LOGO_BODY} />
        <path className="brand-lamp" d={LOGO_LAMP} />
      </g>
    </svg>
  );
}

/** 主题开关的图标：「光」字的上半截，一盏灯和两道光 */
export function LampIcon() {
  const rays = `${LOGO_BODY.split('z').slice(0, 3).join('z')}z`;
  return (
    <svg className="brand-glyph lamp-icon" viewBox="4 0 92 52" width="26" height="14.7" aria-hidden="true">
      <path d={rays} />
      <path className="brand-lamp" d={LOGO_LAMP} />
    </svg>
  );
}

/** 数字：和字标同一套笔画。只作图形，旁边要另有文字或 aria-label */
export function Numerals({ value, height = 29 }) {
  const glyphs = [];
  let x = 0;
  [...String(value)].forEach((ch, i) => {
    const glyph = DIGITS[ch];
    if (!glyph) return;
    const [strokes, fill, width] = glyph;
    glyphs.push(
      <g key={i} transform={`translate(${x})`}>
        {strokes.map(([Tag, attrs], k) => (
          <Tag key={k} {...attrs} />
        ))}
        {fill && <path className="numeral-fill" d={fill} />}
      </g>
    );
    x += width + 10;
  });
  const width = Math.max(1, x - 10);
  return (
    <svg
      className={`numerals ${height < 20 ? 'is-small' : ''}`}
      viewBox={`0 0 ${width} 92`}
      width={((width / 92) * height).toFixed(1)}
      height={height}
      aria-hidden="true"
    >
      {glyphs}
    </svg>
  );
}

/** 一盏灯：读过的文章才亮 */
export function Lamp({ on, label }) {
  return <i className={`lamp-dot ${on ? 'is-on' : ''}`} role={label ? 'img' : undefined} aria-label={label} />;
}
