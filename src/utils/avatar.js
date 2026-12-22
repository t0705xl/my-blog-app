/**
 * 内置 SVG 矢量头像预设与兜底生成器
 * 避免依赖不稳定的第三方图床外链导致 403 或裂图
 */

function encodeSvg(svg) {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg.trim())}`;
}

/** 对嵌入 SVG 文本的特殊 XML 字符进行实体转义，防止异常昵称破坏图片渲染 */
function escapeXml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
    return map[ch];
  });
}

/** 根据首字符生成离线可用的矢量圆形头像 */
export function createLetterAvatar(label = '博', background = '#33508F', color = '#FFFFFF') {
  const char = escapeXml((label || '博').trim().slice(0, 1).toUpperCase());
  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <rect width="120" height="120" fill="${background}"/>
      <text x="60" y="79" text-anchor="middle" font-size="54" font-weight="600"
        font-family="PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif" fill="${color}">${char}</text>
    </svg>
  `);
}

export const AVATAR_PRESETS = [
  {
    id: 'teal-ink',
    label: '青墨',
    url: createLetterAvatar('墨', '#0A7773'),
  },
  {
    id: 'slate-code',
    label: '深蓝',
    url: createLetterAvatar('码', '#33508F'),
  },
  {
    id: 'amber-sun',
    label: '暖阳',
    url: createLetterAvatar('光', '#FFD65C', '#17203A'),
  },
  {
    id: 'rose-petal',
    label: '绯红',
    url: createLetterAvatar('诗', '#C4446F'),
  },
  {
    id: 'emerald-leaf',
    label: '翠竹',
    url: createLetterAvatar('竹', '#4F7A1F'),
  },
  {
    id: 'indigo-night',
    label: '星夜',
    url: createLetterAvatar('星', '#17203A', '#FFD65C'),
  },
];

export const FALLBACK_AVATAR = AVATAR_PRESETS[0].url;
