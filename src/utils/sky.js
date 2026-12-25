/**
 * 此刻武汉的天上有什么：太阳、月亮、行星和恒星的方向。
 * 方向一律是单位向量 [西, 上, 南]，也就是面朝正南时的 [右, 上, 前]。
 * 月亮用《天文年历》的低精度公式（误差约 0.3°），行星用 JPL 的近似轨道根数，肉眼看不出差别。
 */
import { CITY, sunTrack } from './sun';

const RAD = Math.PI / 180;
const TILT = 23.4362 * RAD; // 黄赤交角
const SIN_LAT = Math.sin(CITY.lat * RAD);
const COS_LAT = Math.cos(CITY.lat * RAD);
const J2000 = Date.UTC(2000, 0, 1, 12);

const sin = (deg) => Math.sin(deg * RAD);
const cos = (deg) => Math.cos(deg * RAD);

/** 北京时间的年、月、日、小时数 → 时间戳 */
export const timestampOf = ({ y, m, d, t }) => Date.UTC(y, m - 1, d) + (t - 8) * 36e5;

/** 时角（向西为正）和赤纬 → 方向 */
function toDirection(hourAngle, dec) {
  const cosDec = Math.cos(dec);
  const sinDec = Math.sin(dec);
  const cosHour = Math.cos(hourAngle);
  return [
    cosDec * Math.sin(hourAngle),
    SIN_LAT * sinDec + COS_LAT * cosDec * cosHour,
    SIN_LAT * cosDec * cosHour - COS_LAT * sinDec,
  ];
}

/** 武汉的地方恒星时（弧度）：这一刻正南方的赤经 */
export function siderealTime(ms) {
  const days = (ms - J2000) / 864e5;
  return ((280.46061837 + 360.98564736629 * days + CITY.lon) % 360) * RAD;
}

/** 赤经、赤纬 → 这一刻的方向 */
export const starDirection = (ra, dec, sidereal) => toDirection(sidereal - ra, dec);

/** 太阳的方向，和天光带、归档图用同一套算法 */
export function sunDirection({ y, m, d, t }) {
  const { noon, a } = sunTrack(y, m, d);
  return toDirection((t - noon) * 15 * RAD, Math.asin(a / SIN_LAT));
}

/** 黄经、黄纬（弧度）→ 赤经、赤纬 */
function toEquator(lon, lat) {
  const x = Math.cos(lat) * Math.cos(lon);
  const y = Math.cos(TILT) * Math.cos(lat) * Math.sin(lon) - Math.sin(TILT) * Math.sin(lat);
  const z = Math.sin(TILT) * Math.cos(lat) * Math.sin(lon) + Math.cos(TILT) * Math.sin(lat);
  return [Math.atan2(y, x), Math.asin(z)];
}

/** 月亮：方向和被照亮的比例（0 新月，1 满月） */
export function moonAt(ms, sun) {
  const T = (ms - J2000) / 864e5 / 36525;
  const lon =
    218.32 + 481267.881 * T +
    6.29 * sin(135.0 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + 0.66 * sin(235.7 + 890534.22 * T) +
    0.21 * sin(269.9 + 954397.74 * T) - 0.19 * sin(357.5 + 35999.05 * T) - 0.11 * sin(186.5 + 966404.03 * T);
  const lat =
    5.13 * sin(93.3 + 483202.02 * T) + 0.28 * sin(228.2 + 960400.89 * T) -
    0.28 * sin(318.3 + 6003.15 * T) - 0.17 * sin(217.6 - 407332.21 * T);
  const parallax =
    0.9508 + 0.0518 * cos(135.0 + 477198.87 * T) + 0.0095 * cos(259.3 - 413335.36 * T) +
    0.0078 * cos(235.7 + 890534.22 * T) + 0.0028 * cos(269.9 + 954397.74 * T);

  const [ra, dec] = toEquator(lon * RAD, lat * RAD);
  const far = starDirection(ra, dec, siderealTime(ms));
  // 公式是从地心看的；人站在地面上，月亮会低将近 1°
  const down = Math.sin(parallax * RAD);
  const length = Math.hypot(far[0], far[1] - down, far[2]);
  const direction = [far[0] / length, (far[1] - down) / length, far[2] / length];
  const toSun = direction[0] * sun[0] + direction[1] * sun[1] + direction[2] * sun[2];
  return { direction, fraction: (1 - toSun) / 2 };
}

/*
 * 行星轨道根数（JPL，1800–2050 年适用），J2000 时的值和每世纪的变化：
 * 半长轴、偏心率、倾角、平黄经、近日点黄经、升交点黄经
 */
const EARTH = [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0];
const PLANETS = [
  ['金星', -4.4, 0.72333566, 0.0000039, 0.00677672, -0.00004107, 3.39467605, -0.0007889, 181.9790995, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  ['火星', -1.52, 1.52371034, 0.00001847, 0.0933941, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  ['木星', -9.4, 5.202887, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  ['土星', -8.88, 9.53667594, -0.0012506, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
];

/** 绕太阳的位置（黄道直角坐标，天文单位） */
function orbit(elements, T) {
  const [a, e, i, L, perihelion, node] = [0, 2, 4, 6, 8, 10].map((k) => elements[k] + elements[k + 1] * T);
  const M = ((((L - perihelion) % 360) + 540) % 360) - 180;
  let E = M * RAD;
  for (let k = 0; k < 6; k += 1) E -= (E - e * Math.sin(E) - M * RAD) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = perihelion - node;
  return [
    (cos(w) * cos(node) - sin(w) * sin(node) * cos(i)) * x + (-sin(w) * cos(node) - cos(w) * sin(node) * cos(i)) * y,
    (cos(w) * sin(node) + sin(w) * cos(node) * cos(i)) * x + (-sin(w) * sin(node) + cos(w) * cos(node) * cos(i)) * y,
    sin(w) * sin(i) * x + cos(w) * sin(i) * y,
  ];
}

/** 四颗亮行星的方向和星等 */
export function planetsAt(ms) {
  const T = (ms - J2000) / 864e5 / 36525;
  const sidereal = siderealTime(ms);
  const earth = orbit(EARTH, T);
  return PLANETS.map(([name, brightness, ...elements]) => {
    const p = orbit(elements, T);
    const v = p.map((value, k) => value - earth[k]);
    const fromEarth = Math.hypot(...v);
    const fromSun = Math.hypot(...p);
    // 根数以 2000 年的春分点为准，加上岁差换到今天
    const lon = Math.atan2(v[1], v[0]) + 1.396971 * T * RAD;
    const [ra, dec] = toEquator(lon, Math.asin(v[2] / fromEarth));
    const phase = Math.acos((fromSun ** 2 + fromEarth ** 2 - Math.hypot(...earth) ** 2) / (2 * fromSun * fromEarth)) / RAD;
    const dimming = { 金星: 0.0009 * phase + 0.000239 * phase ** 2 - 0.00000065 * phase ** 3, 火星: 0.016 * phase, 木星: 0.005 * phase }[name] || 0;
    return { name, direction: starDirection(ra, dec, sidereal), mag: brightness + 5 * Math.log10(fromSun * fromEarth) + dimming };
  });
}

/** 月相的名字：月亮在太阳东边时一天天变圆，在西边时一天天变缺 */
export function moonName({ direction: m, fraction }, sun) {
  // 月亮 × 太阳，再看它朝不朝北天极 [0, SIN_LAT, -COS_LAT]
  const waxing = (m[2] * sun[0] - m[0] * sun[2]) * SIN_LAT - (m[0] * sun[1] - m[1] * sun[0]) * COS_LAT > 0;
  if (fraction < 0.02) return '新月';
  if (fraction > 0.985) return '满月';
  if (fraction < 0.44) return waxing ? '蛾眉月' : '残月';
  if (fraction <= 0.56) return waxing ? '上弦月' : '下弦月';
  return waxing ? '盈凸月' : '亏凸月';
}

const COMPASS = ['正南', '西南', '正西', '西北', '正北', '东北', '正东', '东南'];

/** 方向 → 「在东北方」这样的话 */
export function whereIs([west, up, south]) {
  if (up < 0) return '在地平线下';
  if (up > 0.94) return '在头顶附近';
  return `在${COMPASS[(Math.round(Math.atan2(west, south) / (Math.PI / 4)) + 8) % 8]}方`;
}
