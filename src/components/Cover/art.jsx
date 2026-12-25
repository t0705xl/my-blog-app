/**
 * 封面图：每张都画文章里真正讲的那件事。画布 640 × 400，每个颜色都有白天、夜里两种。
 * 底色由 CoverDrawing 统一铺，和题头左半边是同一个颜色（fields.js），中间不会露出接缝。
 */
import { useId } from 'react';
import { LOGO_BODY, LOGO_LAMP } from '../Brand/glyphs';
import { Numerals } from '../Brand';
import { ALTITUDES, sunOf } from '../../utils/sun';
import { clock, dateParts } from '../../utils/time';
import { coverField } from './fields';

const fill = (day, night = day) => ({ fill: `light-dark(${day}, ${night})` });
const line = (day, night, width) => ({
  fill: 'none',
  stroke: `light-dark(${day}, ${night})`,
  strokeWidth: width,
});

const PROVIDER_LINES = [[258, 236], [284, 262], [310, 208], [336, 250], [362, 172]];

/** 三层 Provider 一层套一层，最里面那间亮着灯，光漏到外面两层 */
function Providers() {
  const uid = useId().replace(/:/g, '');
  const id = (name) => `prov-${name}-${uid}`;
  return (
    <>
      <defs>
        <radialGradient id={id('leak')} cx="322" cy="330" r="330" gradientUnits="userSpaceOnUse">
          <stop offset="0.42" style={{ stopColor: 'light-dark(#f2be5c, #7ea6dc)', stopOpacity: 0.34 }} />
          <stop offset="0.72" style={{ stopColor: 'light-dark(#d98b4e, #5b82b8)', stopOpacity: 0.12 }} />
          <stop offset="1" style={{ stopColor: 'light-dark(#d98b4e, #5b82b8)', stopOpacity: 0 }} />
        </radialGradient>
        <linearGradient id={id('room')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'light-dark(#fbf5e8, #4d6c98)' }} />
          <stop offset="0.7" style={{ stopColor: 'light-dark(#efdcb8, #3b5478)' }} />
        </linearGradient>
        <pattern id={id('grid')} width="28" height="28" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1" fill="rgba(255, 255, 255, 0.12)" />
        </pattern>
      </defs>
      <rect x="30" y="-120" width="610" height="620" fill={`url(#${id('grid')})`} />
      <g strokeWidth="1.2">
        <rect className="art-bleed" x="74" y="42" width="488" height="420" rx="24" stroke="rgba(255, 255, 255, 0.16)" style={fill('#1b2946', '#1a253a')} />
        <rect x="114" y="122" width="412" height="360" rx="20" stroke="rgba(255, 255, 255, 0.22)" style={fill('#2c4470', '#263751')} />
      </g>
      <rect y="-120" width="640" height="620" fill={`url(#${id('leak')})`} />
      <rect x="154" y="190" width="336" height="300" rx="18" strokeWidth="1.6" fill={`url(#${id('room')})`} style={{ stroke: 'light-dark(#ffd894, #f0c05a)' }} />

      <g fill="none" stroke="rgba(242, 190, 92, 0.55)" strokeWidth="1.2">
        <path d="M96 90V157H136" />
        <path d="M136 157V227H176" />
      </g>
      <g fill="#f2be5c">
        <circle cx="96" cy="90" r="3.5" />
        <circle cx="136" cy="157" r="3.5" />
      </g>
      <circle cx="176" cy="227" r="4" style={fill('#c9742c', '#f2be5c')} />

      <g fontSize="20" letterSpacing="0.02em">
        <text x="110" y="97" style={fill('rgba(255, 255, 255, 0.88)', 'rgba(232, 238, 246, 0.86)')}>ThemeProvider</text>
        <text x="150" y="164" style={fill('rgba(255, 255, 255, 0.94)', 'rgba(232, 238, 246, 0.92)')}>AuthProvider</text>
        <text x="190" y="234" style={fill('#141c2f', '#fbf4e6')}>BlogProvider</text>
      </g>
      {/* 亮的是第二行：首页的翻页器正好压在它上面，看得见这道光在玻璃里弯过去 */}
      {PROVIDER_LINES.map(([y, w], i) => (
        <rect key={y} x="190" y={y} width={w} height="12" rx="6" style={i === 1 ? fill('#d98b4e', '#e4b45c') : fill('#d3b98a', '#7393c0')} />
      ))}
    </>
  );
}

function RouteGuard() {
  return (
    <>
      <g className="art-route">
        <path d="M164-120V96C164 203.6 210.4 234 286 234C361.6 234 408 203.6 408 96V-120" style={line('#f1632d', '#47604f', 62)} />
        <path d="M165.8 130C175 210.2 219 234 286 234C353 234 397 210.2 406.2 130" style={line('#fff', '#ee9465', 10)} />
        <circle cx="165.8" cy="130" r="21" style={fill('#1d1d1f', '#16211b')} />
        <circle
          cx="406.2"
          cy="130"
          r="19"
          style={{ fill: 'light-dark(#fff, #efe9e0)', stroke: 'light-dark(#1d1d1f, #16211b)', strokeWidth: 12 }}
        />
        <rect x="210" y="200" width="152" height="68" rx="34" style={fill('#1d1d1f', '#16211b')} />
        <g fontSize="29" textAnchor="middle">
          <text x="286" y="244" style={fill('#fff', '#efe9e0')}>/auth</text>
          <text x="286" y="140" style={fill('#1d1d1f', '#eef3ef')}>/write</text>
        </g>
      </g>
    </>
  );
}

function ThemeSwitch() {
  return (
    <>
      <rect x="320" y="-120" width="320" height="620" style={fill('#19191b', '#1a1a1a')} />
      <rect x="130" y="105" width="380" height="190" rx="95" style={fill('#bcbcc6', '#66666b')} />
      <path d="M320 105h95a95 95 0 0 1 0 190h-95z" style={fill('#4a4a50', '#444447')} />
      <circle cx="415" cy="200" r="78" style={fill('#fff', '#dddcd9')} />
    </>
  );
}

const SEARCH_LINES = [
  [26, [[-20, 150], [152, 88], [262, 190], [474, 220]]],
  [92, [[-30, 84], [76, 214], [312, 112], [446, 240]]],
  [284, [[-10, 212], [224, 84], [330, 176], [528, 150]]],
  [350, [[-40, 128], [110, 250], [382, 92], [496, 190]]],
];

function SearchHit() {
  return (
    <>
      <g style={fill('#d6d6dd', '#4a4a4d')}>
        {SEARCH_LINES.flatMap(([y, bars]) =>
          bars.map(([x, w]) => <rect key={`${y}${x}`} x={x} y={y} width={w} height="34" rx="9" />)
        )}
      </g>
      <g fontSize="76" style={fill('#8f8f9a', '#96969b')}>
        <rect x="279" y="155" width="157" height="98" rx="12" style={fill('#ffd21f', '#dfb43a')} />
        <text className="art-cjk" x="129.5" y="231">
          排骨<tspan style={fill('#1d1d1f', '#1f1b0e')}>藕汤</tspan>慢炖数小时
        </text>
      </g>
    </>
  );
}

function HomeScreen() {
  const cells = [0, 1, 2, 3, 4].flatMap((x) => [0, 1, 2].filter((y) => !(x === 2 && y === 1)).map((y) => [x, y]));
  return (
    <>
      <g style={fill('#2f9b95', '#2e6b67')}>
        {cells.map(([x, y]) => (
          <rect key={`${x}${y}`} x={-14 + x * 140} y={-44 + y * 170} width="108" height="108" rx="27" />
        ))}
      </g>
      <g transform="translate(250 130) scale(1.4)">
        <rect width="100" height="100" rx="23" style={fill('#fff', '#262625')} />
        <g transform="translate(18.5 17.5) scale(.63)">
          <path d={LOGO_BODY} style={fill('#0b3f3d', '#e7e5e0')} />
          <path d={LOGO_LAMP} style={fill('#f2a900', '#ffd65c')} />
        </g>
      </g>
    </>
  );
}

function Hash() {
  return (
    <>
      <text x="320" y="372" fontSize="390" textAnchor="middle" style={fill('#fff', '#ead9d5')}>#</text>
    </>
  );
}

const BOOKS = [
  [96, 54, 250, '#f3f6f4', '#c9d0cb'],
  [154, 40, 286, '#e8a13a', '#b48136'],
  [198, 70, 232, '#2f6b53', '#2a5545'],
  [272, 96, 306, '#1d1d1f', '#161616'],
  [372, 46, 262, '#d9573d', '#a34a37'],
  [422, 60, 290, '#f3f6f4', '#c9d0cb'],
  [486, 44, 240, '#2f6b53', '#2a5545'],
];

function Bookshelf() {
  return (
    <>
      <rect y="352" width="640" height="48" style={fill('#1f4636', '#17261f')} />
      {BOOKS.map(([x, w, h, day, night]) => (
        <rect key={x} x={x} y={352 - h} width={w} height={h} rx="4" style={fill(day, night)} />
      ))}
      <text className="art-cjk" fontSize="33" textAnchor="middle" style={fill('#fff', '#e9e7e2')}>
        {[...'代码整洁之道'].map((ch, i) => (
          <tspan key={ch} x="320" y={108 + i * 42}>{ch}</tspan>
        ))}
      </text>
    </>
  );
}

function GridLayout() {
  return (
    <>
      <rect x="110" y="40" width="200" height="200" rx="24" style={fill('#1d1d1f', '#1b1718')} />
      <rect x="330" y="40" width="200" height="90" rx="24" style={fill('#fff', '#d8cbcf')} />
      <rect x="330" y="150" width="90" height="90" rx="24" style={fill('#f0487f', '#a83f62')} />
      <rect x="440" y="150" width="90" height="210" rx="24" style={fill('#fff', '#d8cbcf')} />
      <rect x="110" y="260" width="310" height="100" rx="24" style={fill('#f0487f', '#a83f62')} />
    </>
  );
}

function BaseConfig() {
  return (
    <>
      <g fontSize="30" style={fill('#77777f', '#7b7a76')}>
        <text x="124" y="118">export default {'{'}</text>
        <text x="124" y="288">{'}'}</text>
      </g>
      <text x="160" y="212" fontSize="56" style={fill('#fff', '#e7e5e0')}>
        base: <tspan style={fill('#6fdc8c', '#8cc79b')}>&apos;./&apos;</tspan>
      </text>
    </>
  );
}

/** 新写的文章：画写完那天的天光，灯停在写完的时刻 */
function WrittenAt({ date }) {
  const p = dateParts(date) || { y: 2026, m: 12, d: 22, t: 12 };
  const sun = sunOf(p.y, p.m, p.d);
  const x = (t) => (t / 24) * 640;
  const layers = ALTITUDES.map((a, i) => {
    const [rise, set] = sun(a);
    return { left: x(rise), width: x(set) - x(rise), top: 52 + i * 26, key: a };
  });
  const colors = [['#18243d', '#171f30'], ['#293e66', '#21304a'], ['#5c7ca6', '#304769'], ['#efe3cc', '#3d5678']];
  const lampX = Math.max(34, Math.min(606, x(p.t)));
  const [hours, minutes] = clock(p.t).split(':');
  const width = (hours.length + 2) * 40;
  return (
    <>
      {layers.map((l, i) => (
        <rect key={l.key} x={l.left} y={l.top} width={l.width} height="520" rx={92 - i * 8} style={fill(...colors[i])} />
      ))}
      <g transform={`translate(${320 - width / 2} 206)`} style={{ color: 'light-dark(#141c2f, #f1f4f9)' }}>
        <Numerals value={hours} height={64} />
        <g transform={`translate(${hours.length * 46 + 8} 0)`}>
          <circle cx="0" cy="20" r="5" fill="currentColor" />
          <circle cx="0" cy="44" r="5" fill="currentColor" />
        </g>
        <g transform={`translate(${hours.length * 46 + 22} 0)`}>
          <Numerals value={minutes} height={64} />
        </g>
      </g>
      <circle cx={lampX} cy="330" r="12" style={{ fill: '#f2be5c', stroke: 'light-dark(#0f1626, #111520)', strokeWidth: 4 }} />
    </>
  );
}

const ART = {
  '1776120001001': Providers,
  '1775256002002': RouteGuard,
  '1773960003003': ThemeSwitch,
  '1772145604004': SearchHit,
  '1770417605005': HomeScreen,
  '1768862406006': Hash,
  '1765584007007': Bookshelf,
  '1762905608008': GridLayout,
  '1759708809009': BaseConfig,
};

/** 按文章编号选画；没有专门的画就画写完那天的天光 */
export default function CoverDrawing({ id, date }) {
  const Art = ART[id];
  return (
    <>
      <rect y="-120" width="640" height="640" style={{ fill: coverField(id).background }} />
      {Art ? <Art /> : <WrittenAt date={date} />}
    </>
  );
}
