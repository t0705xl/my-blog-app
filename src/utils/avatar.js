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

/** 根据首字符和渐变色生成离线可用的矢量圆形头像 */
export function createLetterAvatar(label = '博', bgFrom = '#C86428', bgTo = '#A34B17') {
  const char = escapeXml((label || '博').trim().slice(0, 1).toUpperCase());
  return encodeSvg(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgFrom}"/>
          <stop offset="100%" stop-color="${bgTo}"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="60" fill="url(#g)"/>
      <circle cx="94" cy="26" r="18" fill="#ffffff" fill-opacity="0.14"/>
      <circle cx="24" cy="96" r="12" fill="#ffffff" fill-opacity="0.1"/>
      <text x="60" y="75" text-anchor="middle" font-size="50" font-weight="700"
        font-family="PingFang SC, Microsoft YaHei, sans-serif" fill="#ffffff">${char}</text>
    </svg>
  `);
}

export const AVATAR_PRESETS = [
  {
    id: 'teal-ink',
    label: '青墨',
    url: createLetterAvatar('墨', '#14B8A6', '#0F766E'),
  },
  {
    id: 'slate-code',
    label: '深蓝',
    url: createLetterAvatar('码', '#3B82F6', '#1D4ED8'),
  },
  {
    id: 'amber-sun',
    label: '暖阳',
    url: createLetterAvatar('光', '#F59E0B', '#D97706'),
  },
  {
    id: 'rose-petal',
    label: '绯红',
    url: createLetterAvatar('诗', '#F43F5E', '#BE123C'),
  },
  {
    id: 'emerald-leaf',
    label: '翠竹',
    url: createLetterAvatar('竹', '#10B981', '#047857'),
  },
  {
    id: 'indigo-night',
    label: '星夜',
    url: createLetterAvatar('星', '#6366F1', '#4338CA'),
  },
];

export const FALLBACK_AVATAR = AVATAR_PRESETS[0].url;
