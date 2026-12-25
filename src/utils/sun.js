/**
 * 天光：用武汉的经纬度算每天的日出日落（NOAA 公布的算法）。
 * 时间一律是北京时间的小时数，例如 7.27 = 7:16。
 */
export const CITY = { name: '武汉', lat: 30.58, lon: 114.3 };

/** 夜、三段晨昏、白天的分界：太阳中心的高度角（度） */
export const ALTITUDES = [-18, -12, -6, -0.833];

const RAD = Math.PI / 180;
const HOUR8 = 288e5;

/** 某一刻的太阳：视黄经（度）、赤纬（弧度）、时差（分钟） */
function solar(ms) {
  const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525;
  const L = 280.46646 + T * (36000.76983 + T * 0.0003032);
  const M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD;
  const e = 0.016708634 - T * 0.000042037;
  const omega = (125.04 - 1934.136 * T) * RAD;
  const center =
    Math.sin(M) * (1.914602 - T * 0.004817) +
    Math.sin(2 * M) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * M) * 0.000289;
  const longitude = L + center - 0.00569 - 0.00478 * Math.sin(omega);
  const tilt = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(omega)) * RAD;
  const k = Math.tan(tilt / 2) ** 2;
  const L2 = 2 * L * RAD;

  return {
    longitude: ((longitude % 360) + 360) % 360,
    declination: Math.asin(Math.sin(tilt) * Math.sin(longitude * RAD)),
    equation:
      (4 / RAD) *
      (k * Math.sin(L2) -
        2 * e * Math.sin(M) +
        4 * e * k * Math.sin(M) * Math.cos(L2) -
        0.5 * k * k * Math.sin(2 * L2) -
        1.25 * e * e * Math.sin(2 * M)),
  };
}

/** 返回一个函数：给出高度角，得到这一天太阳升过、落下这个高度的时刻 */
export function sunOf(y, m, d) {
  const s = solar(Date.UTC(y, m - 1, d, 4));
  const noon = (720 - 4 * CITY.lon - s.equation + 480) / 60;
  const lat = CITY.lat * RAD;

  return (altitude) => {
    const c =
      (Math.sin(altitude * RAD) - Math.sin(lat) * Math.sin(s.declination)) /
      (Math.cos(lat) * Math.cos(s.declination));
    const half = Math.acos(Math.max(-1, Math.min(1, c))) / RAD / 15;
    return [noon - half, noon + half];
  };
}

/** 这一天是夏至还是冬至：太阳黄经跨过 90°、270° */
export function solstice(y, m, d) {
  const from = solar(Date.UTC(y, m - 1, d) - HOUR8).longitude;
  const to = solar(Date.UTC(y, m - 1, d + 1) - HOUR8).longitude;
  if (from < 90 && to >= 90) return '夏至';
  if (from < 270 && to >= 270) return '冬至';
  return '';
}

/**
 * 这一天太阳高度角的正弦写成 a + b·cos(时角)，noon 是太阳最高的钟点。
 * 3D 年轮把每天的 a、b、noon 交给着色器，逐像素算天色。
 */
export function sunTrack(y, m, d) {
  const s = solar(Date.UTC(y, m - 1, d, 4));
  const lat = CITY.lat * RAD;
  return {
    noon: (720 - 4 * CITY.lon - s.equation + 480) / 60,
    a: Math.sin(lat) * Math.sin(s.declination),
    b: Math.cos(lat) * Math.cos(s.declination),
  };
}

/** 某一刻武汉上空的太阳高度角（度，地平线以上为正，以下为负） */
export function sunAltitude(y, m, d, hour) {
  const { noon, a, b } = sunTrack(y, m, d);
  const sinAlt = a + b * Math.cos((hour - noon) * 15 * RAD);
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) / RAD;
}

/** 按太阳高度角给出大气天色阶段（精密光学语汇，无装饰废话） */
export function skyPhase(alt, hour) {
  const morning = hour < 12;
  if (alt >= 25) return '晴昼';
  if (alt >= 6) return morning ? '初阳' : '斜阳';
  if (alt >= -0.833) return morning ? '黄金日出' : '黄金暮光';
  if (alt >= -6) return morning ? '民用晨曦' : '蓝调时刻';
  if (alt >= -12) return morning ? '航海破晓' : '航海暮色';
  if (alt >= -18) return morning ? '天文微明' : '天文夜幕';
  return '静夜';
}
