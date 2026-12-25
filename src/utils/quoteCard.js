/**
 * 离屏 2x 高清 Canvas「拾光书摘卡」排版引擎（零外部截图库依赖）
 * - 顶部按文章写作当日的武汉真实日出日落绘制物理天光光谱细带
 * - 支持中英文混排自动断行、浅色宣纸/深色石墨纸双款主题切换
 */
import { ALTITUDES, CITY, sunOf } from './sun';
import { clock, dateParts, dayLabel, shortName } from './time';

const SERIF = "'Songti SC', 'Noto Serif CJK SC', 'Source Han Serif SC', 'STSong', Georgia, serif";
const SANS = "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans CJK SC', sans-serif";

const NO_START_PUNCT = new Set(['》', '」', '』', '）', '，', '。', '！', '？', '：', '；', '、', '.', ',', ')', ']']);

function wrapText(ctx, text, maxWidth) {
  const lines = [];
  const paragraphs = String(text || '').trim().split(/\n+/);
  for (const para of paragraphs) {
    let line = '';
    for (const ch of [...para]) {
      const next = line + ch;
      if (ctx.measureText(next).width > maxWidth && line && !NO_START_PUNCT.has(ch)) {
        lines.push(line);
        line = ch;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function renderQuoteCard({ quote, title, author, date, dark = false }) {
  const W = 1080;
  const padX = 92;
  const maxTextW = W - padX * 2;
  const lineH = 66;

  // 预测量行数，自适应卡片高度
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  mCtx.font = `600 38px ${SERIF}`;
  const quoteLines = wrapText(mCtx, quote, maxTextW);
  mCtx.font = `600 26px ${SANS}`;
  const titleLines = wrapText(mCtx, `《${title || '拾光随笔'}》`, maxTextW);

  const H = Math.max(700, 310 + quoteLines.length * lineH + titleLines.length * 40 + 130);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. 纸感底色
  ctx.fillStyle = dark ? '#1c1e24' : '#faf7f1';
  ctx.fillRect(0, 0, W, H);

  // 极轻微纸面氛围暖光
  const bgGlow = ctx.createRadialGradient(W * 0.85, H * 0.12, 20, W * 0.85, H * 0.12, W * 0.72);
  bgGlow.addColorStop(0, dark ? 'rgba(240, 192, 90, 0.08)' : 'rgba(217, 139, 78, 0.09)');
  bgGlow.addColorStop(1, 'transparent');
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, W, H);

  // 2. 顶部 10px 武汉当日物理天光光谱细带
  const p = dateParts(date) || { y: 2026, m: 12, d: 22, t: 12 };
  const sun = sunOf(p.y, p.m, p.d);
  const [rise, set] = sun(ALTITUDES[3]);
  const [civilR, civilS] = sun(ALTITUDES[2]);
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  const stop = (t) => Math.max(0, Math.min(1, t / 24));
  grad.addColorStop(0, '#0f1626');
  grad.addColorStop(stop(civilR), '#293e66');
  grad.addColorStop(stop(rise), '#d98b4e');
  grad.addColorStop(stop((rise + set) / 2), dark ? '#4c698f' : '#efe3cc');
  grad.addColorStop(stop(set), '#d98b4e');
  grad.addColorStop(stop(civilS), '#293e66');
  grad.addColorStop(1, '#0f1626');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 10);

  // 写作时刻小光点
  const dotX = stop(p.t) * W;
  ctx.beginPath();
  ctx.arc(dotX, 10, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#f2be5c';
  ctx.fill();

  // 细边框内嵌
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(20,28,47,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 42, W - 72, H - 78);

  // 3. 顶部日期与天光小记
  ctx.fillStyle = dark ? '#9ea2ac' : '#6b6d75';
  ctx.font = `500 22px ${SANS}`;
  ctx.fillText(
    `${CITY.name} · ${dayLabel(date)} · ${clock(p.t)} 落笔`,
    padX,
    118
  );

  // 4. 优雅超大淡色装饰引号
  ctx.fillStyle = dark ? 'rgba(240, 192, 90, 0.28)' : 'rgba(209, 125, 36, 0.25)';
  ctx.font = `700 132px Georgia, serif`;
  ctx.fillText('“', padX - 10, 238);

  // 5. 摘录正文（衬线体）
  ctx.fillStyle = dark ? '#eceae5' : '#1a1b1e';
  ctx.font = `600 38px ${SERIF}`;
  let y = 264;
  for (const line of quoteLines) {
    ctx.fillText(line, padX, y);
    y += lineH;
  }

  // 6. 底部分隔线与落款
  const footY = y + 54;
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(20,28,47,0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, footY);
  ctx.lineTo(W - padX, footY);
  ctx.stroke();

  ctx.fillStyle = dark ? '#eceae5' : '#1a1b1e';
  ctx.font = `600 26px ${SANS}`;
  let ty = footY + 52;
  for (const line of titleLines) {
    ctx.fillText(line, padX, ty);
    ty += 38;
  }

  ctx.fillStyle = dark ? '#9ea2ac' : '#63656e';
  ctx.font = `400 22px ${SANS}`;
  ctx.fillText(`文 / ${shortName(author) || '拾光作者'}`, padX, ty + 14);

  // 右下角拾光印记
  ctx.textAlign = 'right';
  ctx.fillStyle = dark ? '#f0c05a' : '#b86818';
  ctx.font = `600 22px ${SERIF}`;
  ctx.fillText('拾光博客 · ShiGuang Notes', W - padX, ty + 14);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
