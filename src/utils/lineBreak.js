/**
 * 中文标题按词断行。
 * 浏览器自带的分词会把「路由」「组件」切碎，这里补三条规则：
 * 数字粘住前面的英文；标点、助词、后缀粘前面；其余单字粘后面。
 */
const segmenter = globalThis.Intl?.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
const STICK_TO_PREVIOUS = /^[\s：，。、；！？》）”·%的地得了着过们里中上下时后前性化词度者式型感率级]$/;
const KEEP_WHOLE = /(原页面|无感回跳|暗色主题|桌面级|分词匹配)/;
const NBSP = '\u00a0';

function rawWords(text) {
  return text
    .split(KEEP_WHOLE)
    .flatMap((part, i) => (i % 2 ? [part] : Array.from(segmenter.segment(part), (s) => s.segment)));
}

/** 切成不可再断的小段；浏览器不支持分词时整句返回 */
export function breakUnits(text = '') {
  if (!segmenter) return [String(text)];
  const units = [];
  let glueNext = false;
  for (const word of rawWords(String(text).replace(/([A-Za-z]) (\d)/g, `$1${NBSP}$2`))) {
    const last = units[units.length - 1];
    if (last !== undefined && (glueNext || STICK_TO_PREVIOUS.test(word) || word === NBSP || /[\u00a0《（“]$/.test(last))) {
      units[units.length - 1] += word;
    } else {
      units.push(word);
    }
    glueNext = /^[\u4e00-\u9fa5]$/.test(word) && !STICK_TO_PREVIOUS.test(word);
  }
  return units;
}

/** 在第 k 段后面折行有多别扭：冒号后最好；「Ant Design」不拆；「与」不挂在行尾 */
function penalty(units, k) {
  if (/[：，。！？]\s*$/.test(units[k])) return -0.1;
  if (/、\s*$/.test(units[k])) return -0.07;
  if (/[A-Za-z0-9]\s*$/.test(units[k]) && /^[A-Za-z]/.test(units[k + 1])) return 0.5;
  if (/^[与和]\s*$/.test(units[k])) return 0.3;
  return 0.05;
}

/**
 * 在放得下的最少行数里，挑各行最匀称的折法。
 * measure(str) 返回像素宽，返回值是要在其后换行的段序号集合。
 */
export function balancedBreaks(units, maxWidth, measure) {
  const n = units.length;
  if (n < 2 || !maxWidth) return new Set();
  const widths = units.map(measure);
  const space = measure(' ');
  const lineWidth = (a, b) => {
    let total = 0;
    for (let k = a; k <= b; k += 1) total += widths[k];
    return total - (/\s$/.test(units[b]) ? space : 0);
  };

  let lines = 1;
  let from = 0;
  for (let k = 0; k < n; k += 1) {
    if (k > from && lineWidth(from, k) > maxWidth) {
      lines += 1;
      from = k;
    }
  }
  const average = lineWidth(0, n - 1) / lines;
  const cost = (a, b) => ((lineWidth(a, b) - average) / maxWidth) ** 2;

  const best = (a, left) => {
    if (left === 1) return lineWidth(a, n - 1) <= maxWidth || a === n - 1 ? [cost(a, n - 1), []] : [9, []];
    let result = [99, []];
    for (let k = a; k < n - 1; k += 1) {
      if (k > a && lineWidth(a, k) > maxWidth) break;
      const [rest, cuts] = best(k + 1, left - 1);
      const total = rest + cost(a, k) + penalty(units, k);
      if (total < result[0]) result = [total, [k, ...cuts]];
    }
    return result;
  };
  return new Set(best(0, lines)[1]);
}
