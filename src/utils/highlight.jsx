/**
 * 全文搜索辅助工具：关键词高亮、Markdown 清洗、摘要片段提取与预计阅读时长计算
 */

/**
 * 去除 Markdown 标记符号，便于全文搜索匹配与提取纯文本摘要
 */
export function stripMarkdown(markdown = '') {
  return String(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/\|/g, ' ')
    .replace(/[*_~>-]{1,3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 供全文搜索用的纯文本：只去掉排版符号，保留代码内容和连字符，「data-theme」「vite.config.js」都搜得到
 */
export function toSearchText(markdown = '') {
  return String(markdown)
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/^\s*\|?[\s:|-]*-{3,}[\s:|-]*$/gm, ' ')
    .replace(/```\w*/g, ' ')
    .replace(/^\s*[-+]\s+(\[[ x]\]\s*)?/gim, ' ')
    .replace(/^\s*>\s?/gm, ' ')
    .replace(/^#{1,6}\s+/gm, ' ')
    .replace(/[`*|~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 把搜索框里的内容按空格拆成小写关键词
 */
export function splitKeywords(query = '') {
  return String(query).trim().toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * 转义正则表达式特殊字符
 */
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 将文本中匹配搜索词（支持空格分词）的部分包装为 <mark> 高亮元素
 */
export function highlightText(text, query) {
  if (!text) return '';
  const trimmed = (query || '').trim();
  if (!trimmed) return text;

  const keywords = trimmed
    .split(/\s+/)
    .filter(Boolean)
    .map(escapeRegExp);

  if (keywords.length === 0) return text;

  const regex = new RegExp(`(${keywords.join('|')})`, 'gi');
  const parts = String(text).split(regex);

  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="search-highlight">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

/**
 * 找出「标题和摘要里没有、正文里有」的第一个关键词，返回它附近的一段正文；没有则返回 null
 */
export function extractContentSnippet(post, query, before = 24, after = 56) {
  const shown = `${post.title} ${post.summary}`.toLowerCase();
  const plain = toSearchText(post.content);
  const lower = plain.toLowerCase();
  const term = splitKeywords(query).find((word) => !shown.includes(word) && lower.includes(word));
  if (!term) return null;

  const at = lower.indexOf(term);
  const start = Math.max(0, at - before);
  const end = Math.min(plain.length, at + term.length + after);
  return `${start > 0 ? '…' : ''}${plain.slice(start, end)}${end < plain.length ? '…' : ''}`;
}

/**
 * 估算文章阅读时长（按中文 320 字/分钟 + 英文词组综合估算）
 */
export function estimateReadingTime(content = '') {
  const plain = stripMarkdown(content);
  const chineseChars = (plain.match(/[\u4e00-\u9fa5]/g) || []).length;
  const englishWords = (plain.match(/[a-zA-Z0-9]+/g) || []).length;
  const totalUnits = chineseChars + englishWords * 1.5;
  return Math.max(1, Math.ceil(totalUnits / 320));
}

/**
 * 将标题文本转换为锚点 ID
 */
function buildHeadingId(level, rawText = '') {
  const clean = String(rawText)
    .replace(/[`*_~[\]]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-|-$/g, '');
  return `h${level}-${clean || 'section'}`;
}

/**
 * 返回一个按出现顺序取锚点的函数：同名标题从第二个起加 -2、-3，目录才能跳到正确的那一处
 */
export function createHeadingIds() {
  const used = new Map();
  return (level, rawText) => {
    const base = buildHeadingId(level, rawText);
    const n = (used.get(base) || 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

/**
 * 提取 Markdown 正文中的 H2 / H3 标题用于文章详情页目录导航（TOC）
 */
export function extractHeadings(markdown = '') {
  const headings = [];
  const nextId = createHeadingIds();
  let inCodeBlock = false;

  for (const line of String(markdown).split('\n')) {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const text = match[2].replace(/[`*_~[\]]/g, '').trim();
      headings.push({ id: nextId(level, text), level, text });
    }
  }
  return headings;
}

/**
 * 安全解析 YYYY-MM-DD HH:mm:ss 格式日期字符串为时间戳，兼容 Safari 等浏览器
 */
export function parseDateTime(dateStr) {
  if (!dateStr) return 0;
  const normalized = String(dateStr).trim().replace(' ', 'T');
  const ts = Date.parse(normalized);
  return Number.isNaN(ts) ? 0 : ts;
}

/**
 * 格式化时间为 YYYY-MM-DD HH:mm:ss（北京时间，和天光图同一套时间）
 */
export function formatDateTime(date = new Date()) {
  return new Date(date.getTime() + 288e5).toISOString().slice(0, 19).replace('T', ' ');
}
