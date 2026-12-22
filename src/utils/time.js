/**
 * 时间工具：全站都按北京时间，和电脑设在哪个时区无关。
 * 「小时数」指一天里的第几个小时，带小数，例如 20.25 = 20:15。
 */
import { sunOf } from './sun';

const HOUR8 = 288e5;

/** 现在的北京时间 */
export function beijingNow() {
  const d = new Date(Date.now() + HOUR8);
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    t: d.getUTCHours() + d.getUTCMinutes() / 60,
  };
}

/** 把 YYYY-MM-DD HH:mm:ss 拆成年、月、日和小时数；格式不对时返回 null */
export function dateParts(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(str || ''));
  if (!m) return null;
  return { y: +m[1], m: +m[2], d: +m[3], t: m[4] ? +m[4] + +m[5] / 60 : 12 };
}

/** 20.25 → 20:15 */
export function clock(t) {
  const k = Math.round(t * 60);
  return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}`;
}

/** 14.12 → 14 小时 7 分 */
export function duration(h) {
  const k = Math.round(h * 60);
  const a = Math.floor(k / 60);
  const b = k % 60;
  return [a && `${a} 小时`, b && `${b} 分`].filter(Boolean).join(' ') || '不到 1 分';
}

/** 写完那一刻离日出或日落多久 */
export function sunPhrase(dateStr) {
  const p = dateParts(dateStr);
  if (!p) return '';
  const [rise, set] = sunOf(p.y, p.m, p.d)(-0.833);
  if (p.t < rise) return `日出前 ${duration(rise - p.t)}`;
  if (p.t > set) return `日落后 ${duration(p.t - set)}`;
  return p.t - rise < set - p.t ? `日出后 ${duration(p.t - rise)}` : `日落前 ${duration(set - p.t)}`;
}

/** 12 月 10 日；不是今年的带上年份 */
export function dayLabel(dateStr) {
  const p = dateParts(dateStr);
  if (!p) return dateStr || '';
  return `${p.y === beijingNow().y ? '' : `${p.y} 年 `}${p.m} 月 ${p.d} 日`;
}

/** 按时段问候 */
export function greetingWord(t = beijingNow().t) {
  if (t >= 5 && t < 11) return '早上好';
  if (t >= 11 && t < 18) return '下午好';
  return '晚上好';
}

/** 昵称里的「（管理员）」旁边已有角色标记，不重复写 */
export function shortName(name = '') {
  return name.replace(/[（(].*?[）)]\s*$/, '').trim() || name;
}
