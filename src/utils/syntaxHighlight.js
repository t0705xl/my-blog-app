/**
 * 零依赖轻量词法高亮器（纯 React Token 输出，无 dangerouslySetInnerHTML）
 * 支持 JavaScript / TypeScript / JSX / CSS / HTML / JSON / Bash
 */

const JS_KEYWORDS = new Set([
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'delete',
  'else', 'export', 'extends', 'false', 'finally', 'for', 'from', 'function', 'if', 'import',
  'in', 'instanceof', 'let', 'new', 'null', 'of', 'return', 'static', 'super', 'switch',
  'this', 'throw', 'true', 'try', 'typeof', 'undefined', 'var', 'void', 'while', 'yield',
]);

const BASH_KEYWORDS = new Set([
  'cd', 'echo', 'export', 'git', 'grep', 'ls', 'mkdir', 'node', 'npm', 'npx', 'rm', 'sudo', 'vite',
]);

// 单遍优先匹配正则：注释 > 字符串 > 标签/属性 > CSS属性/变量 > 数字 > 函数调用 > 标识符
const TOKEN_RE =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|^\s*#[^\n]*)|(`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")|(<\/?[A-Za-z][\w.-]*|\/>)|(var\(--[\w-]+\)|--[\w-]+|@[a-z-]+)|(\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|ms|s|deg)?\b)|(\b[A-Za-z_$][\w$]*(?=\s*\())|(\b[A-Za-z_$][\w$-]*\b)/gm;

/** 将源码解析为二维行数组，每行由 { type, text } 组成 */
export function tokenizeCode(code = '', lang = '') {
  const normalized = String(lang || '').toLowerCase();
  const isCss = normalized === 'css' || normalized === 'scss';
  const isBash = normalized === 'bash' || normalized === 'sh' || normalized === 'shell';
  const isJson = normalized === 'json';

  const tokens = [];
  let lastIndex = 0;
  TOKEN_RE.lastIndex = 0;

  let match;
  while ((match = TOKEN_RE.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'plain', text: code.slice(lastIndex, match.index) });
    }
    const [full, comment, str, tag, cssVar, num, fn, ident] = match;
    let type = 'plain';
    if (comment) type = 'comment';
    else if (str) type = isJson && code.slice(match.index + full.length).trimStart().startsWith(':') ? 'attr' : 'string';
    else if (tag) type = 'tag';
    else if (cssVar) type = 'attr';
    else if (num) type = 'number';
    else if (fn) type = JS_KEYWORDS.has(fn) ? 'keyword' : 'fn';
    else if (ident) {
      if (isBash && BASH_KEYWORDS.has(ident)) type = 'keyword';
      else if (!isCss && JS_KEYWORDS.has(ident)) type = 'keyword';
      else if (isCss && code.slice(match.index + full.length).trimStart().startsWith(':')) type = 'attr';
      else if (/^[A-Z]/.test(ident) && !isBash) type = 'type';
    }

    tokens.push({ type, text: full });
    lastIndex = match.index + full.length;
  }

  if (lastIndex < code.length) {
    tokens.push({ type: 'plain', text: code.slice(lastIndex) });
  }

  // 按换行切分到逐行结构，便于渲染精准行号
  const lines = [[]];
  for (const tok of tokens) {
    const parts = tok.text.split('\n');
    parts.forEach((part, idx) => {
      if (idx > 0) lines.push([]);
      if (part) lines[lines.length - 1].push({ type: tok.type, text: part });
    });
  }
  return lines;
}
