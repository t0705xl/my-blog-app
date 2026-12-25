import { useEffect, useMemo, useState } from 'react';
import { splitKeywords } from './highlight';

/**
 * 拼音搜索：把「wuhan」「wh」换成文章里真实出现的「武汉」，后面的筛选和高亮照旧按汉字走。
 * 拼音库有 300 KB，第一次输入字母时才下载；没下载完或断网时就是普通搜索。
 */
let match = null;
let loading = null;
const load = () => {
  loading ||= import('pinyin-pro')
    .then((lib) => {
      match = lib.match;
    })
    .catch(() => {
      loading = null;
    });
  return loading;
};

const isPinyin = (word) => /^[a-z]{2,}$/.test(word);

/** 在一段文字里找出所有读音对得上、且全是汉字的词 */
function findWords(text, word) {
  const found = [];
  let rest = text;
  for (let hit = match(rest, word, { continuous: true }); hit?.length; hit = match(rest, word, { continuous: true })) {
    const at = hit[0];
    const end = hit[hit.length - 1] + 1;
    const part = rest.slice(at, end);
    if (/^[\u4e00-\u9fa5]+$/.test(part)) found.push(part);
    rest = rest.slice(at + 1);
  }
  return found;
}

/** 一篇文章里可以用拼音搜的文字。只打两个字母时范围收窄到标题一类，免得什么都对得上 */
export const postTexts = (post) => ({
  main: [post.title, post.category, post.author, ...(post.tags || [])],
  more: [post.summary],
});

/**
 * 返回每个关键词的几种写法，第一种是原样，例如 [['wuhan', '武汉']]。
 * sources：[{ main: [文字], more: [文字] }]
 */
export function useSearchWords(query, sources) {
  const [ready, setReady] = useState(Boolean(match));
  const needed = splitKeywords(query).some(isPinyin);

  useEffect(() => {
    if (!needed || ready) return undefined;
    let alive = true;
    load().then(() => alive && setReady(Boolean(match)));
    return () => {
      alive = false;
    };
  }, [needed, ready]);

  return useMemo(
    () =>
      splitKeywords(query).map((word) => {
        if (!ready || !isPinyin(word)) return [word];
        const texts = sources.flatMap(({ main, more = [] }) => (word.length > 2 ? [...main, ...more] : main));
        return [word, ...new Set(texts.filter(Boolean).flatMap((text) => findWords(text, word)))];
      }),
    [query, sources, ready]
  );
}

/** 每个关键词至少有一种写法出现在文字里 */
export const hasWords = (text, words) => words.every((forms) => forms.some((form) => text.includes(form)));
