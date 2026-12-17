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
 * 当搜索词命中正文内容时，提取关键词附近的上下文预览片段
 */
export function extractContentSnippet(content, query, maxLength = 120) {
  const plain = stripMarkdown(content);
  const trimmed = (query || '').trim();
  if (!trimmed) return plain.slice(0, maxLength);

  const firstTerm = trimmed.split(/\s+/).filter(Boolean)[0];
  if (!firstTerm) return plain.slice(0, maxLength);

  const idx = plain.toLowerCase().indexOf(firstTerm.toLowerCase());
  if (idx === -1) return null;

  const start = Math.max(0, idx - 32);
  const end = Math.min(plain.length, idx + maxLength - 32);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < plain.length ? '…' : '';
  return `${prefix}${plain.slice(start, end)}${suffix}`;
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
 * 将标题文本转换为稳定的纯函数锚点 ID（不含可变序号，完全兼容 React 19 严格模式与编译器）
 */
export function buildHeadingId(level, rawText = '') {
  const clean = String(rawText)
    .replace(/[`*_~[\]]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
    .replace(/^-|-$/g, '');
  return `h${level}-${clean || 'section'}`;
}

/**
 * 提取 Markdown 正文中的 H2 / H3 标题用于文章详情页目录导航（TOC）
 */
export function extractHeadings(markdown = '') {
  const headings = [];
  const seen = new Set();
  const lines = String(markdown).split('\n');
  let inCodeBlock = false;

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = line.match(/^(#{2,3})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const rawText = match[2].replace(/[`*_~[\]]/g, '').trim();
      const id = buildHeadingId(level, rawText);
      if (!seen.has(id)) {
        seen.add(id);
        headings.push({ id, level, text: rawText });
      }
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
 * 格式化当前时间为 YYYY-MM-DD HH:mm:ss
 */
export function formatDateTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const h = pad(date.getHours());
  const min = pad(date.getMinutes());
  const s = pad(date.getSeconds());
  return `${y}-${m}-${d} ${h}:${min}:${s}`;
}
