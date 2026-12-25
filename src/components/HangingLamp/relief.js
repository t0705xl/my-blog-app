/**
 * 把页面量成一张高度图，给灯投影用。
 *
 * 字有厚度，封面、按钮、面板是垫起来的薄板；封面画里每个图形再叠一层，像剪纸。
 * 不截图：量下每一行字、每块板、每个图形的位置，再按高度重画到一张画布上。
 *
 * 画布的三个通道：
 *   红  这一点有没有凸起的字或图形
 *   绿  它比底下的板高多少
 *   蓝  底下的板有多高
 * 全部用「叠加」画，先后次序不影响结果。会动的部分（轮播、吸住的侧栏）各成一组，
 * 组里记的是相对位置，画的时候按那一组现在在哪里平移，所以滚动和轮播都不用重新量。
 */

/** 通道值 1 对应多少像素高 */
export const HEIGHT_UNIT = 64;

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'VIDEO', 'CANVAS', 'TEXTAREA', 'BR', 'HR']);
const MOVERS = '.hero-stage > .slide, .slide-say, .slide-art';
const PICTURES = '.cover, .slide-art';
const PICTURE_HEIGHT = 11;
const FLAT = '.sky-band-track, .year-plot, .year-ring, .hero-timer-track, .reading-line, [data-flat]';
const FIELDS = '.ant-input, .ant-input-affix-wrapper, .ant-select';
const SHAPES = 'rect, circle, ellipse, path, line, polygon, polyline, text';
const UNSEEN = 'defs, clipPath, mask, pattern, symbol, marker';

const channel = (height) => Math.max(0, Math.min(255, Math.round((height / HEIGHT_UNIT) * 255)));
const range = document.createRange();
const ruler = document.createElement('canvas').getContext('2d');
// 同一个字体在中文环境里的「1」要窄一些，不说明语言的话画布会排得比页面宽
const setLanguage = (ctx) => {
  ctx.lang = document.documentElement.lang;
};
setLanguage(ruler);
const fontMetrics = new Map();

function metricsOf(font) {
  if (!fontMetrics.has(font)) {
    ruler.font = font;
    const m = ruler.measureText('国');
    fontMetrics.set(font, [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent]);
  }
  return fontMetrics.get(font);
}

/** 颜色的不透明度；none、渐变这类算 0 */
function alphaOf(color) {
  if (!color || color === 'none' || color === 'transparent' || color.startsWith('url')) return 0;
  const parts = color.match(/[\d.]+/g) || [];
  if (color.includes('/')) return Number(parts.at(-1));
  return color.startsWith('rgba') ? Number(parts[3]) : 1;
}

/** 一段文字被排成了哪几行，每行是哪些字、在哪里 */
function linesOf(node, keepSpaces) {
  range.selectNodeContents(node);
  const rows = [];
  for (const r of range.getClientRects()) {
    if (r.width < 0.5 || r.height < 1) continue;
    const row = rows.at(-1);
    if (row && Math.abs(row.top - r.top) < 3) {
      row.left = Math.min(row.left, r.left);
      row.right = Math.max(row.right, r.right);
    } else {
      rows.push({ left: r.left, right: r.right, top: r.top, height: r.height });
    }
  }
  const tidy = (s) => (keepSpaces ? s.replace(/\n/g, '') : s.replace(/\s+/g, ' '));
  if (rows.length < 2) {
    if (rows.length) rows[0].text = tidy(node.data);
    return rows;
  }
  const { length } = node.data;
  // 第一个落在这一行（或更下面）的字
  const firstAt = (top) => {
    let a = 0;
    let b = length;
    while (a < b) {
      const mid = (a + b) >> 1;
      let probe = mid;
      let box = null;
      for (; probe < b; probe += 1) {
        range.setStart(node, probe);
        range.setEnd(node, probe + 1);
        box = range.getBoundingClientRect();
        if (box.height) break;
      }
      if (probe < b && box.top < top - 2) a = probe + 1;
      else b = mid;
    }
    return a;
  };
  let from = 0;
  rows.forEach((row, i) => {
    const to = i + 1 < rows.length ? firstAt(rows[i + 1].top) : length;
    row.text = tidy(node.data.slice(from, to));
    from = to;
  });
  return rows;
}

function outlineOf(el) {
  const path = new Path2D();
  const get = (name) => el[name]?.baseVal?.value ?? 0;
  switch (el.tagName) {
    case 'rect': {
      const w = get('width');
      const h = get('height');
      const r = Math.min(get('rx') || get('ry'), w / 2, h / 2);
      path.roundRect(get('x'), get('y'), w, h, r);
      break;
    }
    case 'circle':
      path.arc(get('cx'), get('cy'), get('r'), 0, Math.PI * 2);
      break;
    case 'ellipse':
      path.ellipse(get('cx'), get('cy'), get('rx'), get('ry'), 0, 0, Math.PI * 2);
      break;
    case 'line':
      path.moveTo(get('x1'), get('y1'));
      path.lineTo(get('x2'), get('y2'));
      break;
    case 'path':
      return new Path2D(el.getAttribute('d') || '');
    default:
      [...(el.points || [])].forEach((p, i) => (i ? path.lineTo(p.x, p.y) : path.moveTo(p.x, p.y)));
      if (el.tagName === 'polygon') path.closePath();
  }
  return path;
}

/**
 * 量一遍 root。结果是若干组 { el, sticky, fade, ops }，交给 paintRelief 画。
 *
 * 给了 from、to（文档纵坐标）就只量这一段，当场要用时用它；不给就量整页，
 * 可以分成小片慢慢量：run(毫秒) 最多跑这么久，量完返回 true。
 */
export function createSurvey(root, from = -Infinity, to = Infinity) {
  const viewWidth = document.documentElement.clientWidth;
  const groups = [];
  const outside = (r) => r.bottom + window.scrollY < from || r.top + window.scrollY > to;

  const openGroup = (el, sticky = false) => {
    const r = el.getBoundingClientRect();
    const fade = el.matches('.has-fade .slide-art') ? { vertical: window.innerWidth <= 860, width: r.width, height: r.height } : null;
    const group = { el, sticky, fade, ops: [] };
    groups.push(group);
    return group;
  };

  const addText = (node, css, group, origin, clip) => {
    const size = parseFloat(css.fontSize);
    if (size < 9) return;
    const font = `${css.fontStyle} ${css.fontWeight} ${size}px ${css.fontFamily}`;
    const [ascent, descent] = metricsOf(font);
    const height = channel(Math.max(2.4, Math.min(14, size * 0.4 - 2.6)));
    const pre = css.whiteSpace.startsWith('pre');
    linesOf(node, pre).forEach((row) => {
      if (!/\S/.test(row.text || '')) return;
      const x = row.left - origin.left;
      const top = row.top - origin.top;
      const middle = top + row.height / 2;
      if (clip && (middle < clip.top || middle > clip.bottom || x > clip.right || row.right - origin.left < clip.left)) return;
      ruler.font = font;
      // 行首行尾的空格有时占位、有时被浏览器收掉，拿宽度对一下就知道是哪种
      const width = row.right - row.left;
      const { text, natural } = (pre ? [row.text] : [row.text, row.text.trimEnd(), row.text.trimStart(), row.text.trim()])
        .map((t) => ({ text: t, natural: ruler.measureText(t).width }))
        .reduce((best, t) => (Math.abs(t.natural - width) < Math.abs(best.natural - width) - 0.2 ? t : best));
      const chars = [...text].length;
      group.ops.push({
        kind: 'text',
        font,
        text,
        x,
        y: top + (row.height - ascent - descent) / 2 + ascent,
        top,
        bottom: top + row.height,
        // 浏览器排版和画布排版差的那一点，平摊到每个字
        spacing: Math.max(-3, Math.min(6, (width - natural) / chars || 0)),
        height,
      });
    });
  };

  const addArt = (svg, group, origin, clip, total) => {
    const frame = svg.getBoundingClientRect();
    if (!frame.width) return;
    const shapes = [...svg.querySelectorAll(SHAPES)];
    if (shapes.length > 260) return;
    const ops = [];
    shapes.forEach((shape) => {
      if (shape.closest(UNSEEN)) return;
      const css = getComputedStyle(shape);
      if (css.display === 'none' || (css.visibility === 'hidden' && !svg.closest('.hero-stage'))) return;
      const opacity = Number(css.opacity) || 0;
      const filled = alphaOf(css.fill) * Number(css.fillOpacity) * opacity;
      const lined = alphaOf(css.stroke) * Number(css.strokeOpacity) * opacity;
      const m = shape.getScreenCTM();
      if (!m || Math.max(filled, lined) < 0.12) return;
      const matrix = [m.a, m.b, m.c, m.d, m.e - origin.left, m.f - origin.top];
      const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
      const height = channel(total ?? Math.max(2.6, Math.min(8, scale * 7)));
      if (shape.tagName === 'text') {
        const font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
        const count = shape.getNumberOfChars();
        const glyphs = [...shape.textContent].slice(0, count).map((ch, i) => {
          const at = shape.getStartPositionOfChar(i);
          return [ch, at.x, at.y];
        });
        ops.push({ kind: 'glyphs', font, glyphs, matrix, height });
        return;
      }
      const r = shape.getBoundingClientRect();
      // 铺满整张画的是底色，不是凸起的东西
      if (r.width * r.height > frame.width * frame.height * 0.82 || (r.width < 1 && r.height < 1)) return;
      ops.push({
        kind: 'shape',
        path: outlineOf(shape),
        matrix,
        fill: filled >= 0.12,
        line: lined >= 0.12 ? parseFloat(css.strokeWidth) : 0,
        cap: css.strokeLinecap,
        height,
      });
    });
    if (!ops.length) return;
    group.ops.push({
      kind: 'art',
      top: frame.top - origin.top,
      bottom: frame.bottom - origin.top,
      clip,
      ops,
    });
  };

  const rootGroup = openGroup(root);
  const queue = [[root, rootGroup, null, getComputedStyle(document.body).backgroundColor, false]];

  // outer：外面几层 overflow 裁出来的框，和组里的东西一样记相对位置
  const visit = ([el, parentGroup, outer, ground, inButton]) => {
    if (SKIP.has(el.tagName) || el.matches(FLAT)) return;
    const css = getComputedStyle(el);
    if (css.display === 'none' || css.position === 'fixed') return;
    const mover = el.matches(MOVERS);
    // 轮播里藏着的那几张也量：滑出来时马上就要用
    if (css.visibility === 'hidden' && !mover && !parentGroup.el.matches(MOVERS)) return;
    if (!mover && Number(css.opacity) < 0.05) return;
    const r = el.getBoundingClientRect();
    if (r.height && outside(r) && css.display !== 'contents') return;

    const sticky = css.position === 'sticky';
    const group = mover || sticky ? openGroup(el, sticky) : parentGroup;
    const origin = group.el.getBoundingClientRect();
    let clip = outer;
    if (outer && group !== parentGroup) {
      const before = parentGroup.el.getBoundingClientRect();
      const dx = before.left - origin.left;
      const dy = before.top - origin.top;
      clip = { ...outer, left: outer.left + dx, right: outer.right + dx, top: outer.top + dy, bottom: outer.bottom + dy };
    }

    if (el instanceof SVGElement) {
      if (el.tagName === 'svg') addArt(el, group, origin, clip, el.closest(PICTURES) ? undefined : 4);
      return;
    }

    const picture = el.matches('.cover') || el.tagName === 'IMG';
    const backdrop = css.backgroundColor;
    const solid = alphaOf(backdrop) > 0.4 && backdrop !== ground;
    const wide = r.width > viewWidth * 0.94;
    // 按钮上的字是印上去的，不凸起：亮底黑字再投影子会显脏
    const onButton = inButton || (solid && r.height < 64);
    if ((picture || solid) && !wide && r.width > 6 && r.height > 6 && !el.parentElement?.matches(PICTURES)) {
      const corner = css.borderTopLeftRadius;
      const own = corner.endsWith('%') ? (parseFloat(corner) / 100) * r.width : parseFloat(corner) || 0;
      // 头像这类：圆角在外面裁图的那层上
      const cropped = clip && Math.abs(clip.right - clip.left - r.width) < 3 && Math.abs(clip.bottom - clip.top - r.height) < 3;
      const radius = Math.max(own, cropped ? clip.radius : 0);
      group.ops.push({
        kind: 'plate',
        x: r.left - origin.left,
        y: r.top - origin.top,
        w: r.width,
        h: r.height,
        top: r.top - origin.top,
        bottom: r.bottom - origin.top,
        radius: Math.min(radius, r.width / 2, r.height / 2),
        // 输入框比按钮低：它是用来填的，不是用来按的
        height: channel(picture ? PICTURE_HEIGHT : el.matches(FIELDS) ? 2 : r.height < 64 ? 5 : 3),
      });
    }

    let inner = clip;
    if (css.overflowX !== 'visible' || css.overflowY !== 'visible') {
      inner = {
        left: Math.max(clip?.left ?? -1e6, r.left - origin.left),
        top: Math.max(clip?.top ?? -1e6, r.top - origin.top),
        right: Math.min(clip?.right ?? 1e6, r.right - origin.left),
        bottom: Math.min(clip?.bottom ?? 1e6, r.bottom - origin.top),
        radius: css.borderTopLeftRadius.endsWith('%') ? r.width * parseFloat(css.borderTopLeftRadius) / 100 : parseFloat(css.borderTopLeftRadius) || 0,
      };
    }
    for (const child of el.childNodes) {
      if (child.nodeType === 1) queue.push([child, group, inner, solid ? backdrop : ground, onButton]);
      else if (child.nodeType === 3 && !onButton && /\S/.test(child.data)) addText(child, css, group, origin, inner);
    }
  };

  return {
    run(budget = Infinity) {
      const start = performance.now();
      while (queue.length) {
        visit(queue.pop());
        if (performance.now() - start > budget) break;
      }
      return queue.length === 0;
    },
    finish() {
      groups.forEach((group) => group.ops.sort((a, b) => (a.font || '').localeCompare(b.font || '')));
      // 带渐隐的画先画：渐隐是把那一块整个压低，不能压到后面的字
      return groups.sort((a, b) => Number(Boolean(b.fade)) - Number(Boolean(a.fade)));
    },
  };
}

function drawArt(ctx, op, scale, x, y) {
  ctx.save();
  if (op.clip) {
    const { left, top, right, bottom, radius } = op.clip;
    ctx.beginPath();
    ctx.roundRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top), radius);
    ctx.clip();
  }
  op.ops.forEach((shape) => {
    const [a, b, c, d, e, f] = shape.matrix;
    ctx.setTransform(scale * a, scale * b, scale * c, scale * d, scale * (e + x), scale * (f + y));
    ctx.fillStyle = `rgb(255, ${shape.height}, 0)`;
    ctx.strokeStyle = ctx.fillStyle;
    if (shape.kind === 'glyphs') {
      ctx.font = shape.font;
      ctx.letterSpacing = '0px';
      shape.glyphs.forEach(([ch, gx, gy]) => ctx.fillText(ch, gx, gy));
      return;
    }
    if (shape.fill) ctx.fill(shape.path);
    if (shape.line) {
      ctx.lineWidth = shape.line;
      ctx.lineCap = shape.cap;
      ctx.stroke(shape.path);
    }
  });
  ctx.restore();
}

/** 轮播里这会儿没露面的那几张 */
const isAway = (el) => el.style.visibility === 'hidden' || el.closest('.slide')?.style.visibility === 'hidden';

/** 这一组现在要不要画。steady：正在滚动，吸住的侧栏先不画，停下来再画 */
const isShown = (group, steady) => group.ops.length > 0 && !(steady && group.sticky) && group.el.isConnected && !isAway(group.el);

/** 把量好的各组画到画布上。画布左上角对应文档的 (0, top)，每个 CSS 像素占 scale 个画布像素 */
export function paintRelief(ctx, groups, top, scale, steady = false) {
  const { width, height } = ctx.canvas;
  const tall = height / scale;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'alphabetic';
  setLanguage(ctx);
  groups.forEach((group) => {
    if (!isShown(group, steady)) return;
    const { fade, ops } = group;
    const r = group.el.getBoundingClientRect();
    const x = r.left;
    const y = r.top + window.scrollY - top;
    if (x > width / scale || r.right < 0) return;
    const home = () => ctx.setTransform(scale, 0, 0, scale, x * scale, y * scale);
    ctx.globalCompositeOperation = 'lighter';
    home();
    ops.forEach((op) => {
      if (y + op.bottom < -20 || y + op.top > tall + 20) return;
      if (op.kind === 'text') {
        ctx.fillStyle = `rgb(255, ${op.height}, 0)`;
        ctx.font = op.font;
        ctx.letterSpacing = `${op.spacing.toFixed(3)}px`;
        ctx.fillText(op.text, op.x, op.y);
      } else if (op.kind === 'plate') {
        ctx.fillStyle = `rgb(0, 0, ${op.height})`;
        ctx.beginPath();
        ctx.roundRect(op.x, op.y, op.w, op.h, op.radius);
        ctx.fill();
      } else {
        drawArt(ctx, op, scale, x, y);
        home();
      }
    });
    if (!fade) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    const slope = fade.vertical
      ? ctx.createLinearGradient(0, y + r.height, 0, y + r.height * 0.78)
      : ctx.createLinearGradient(x, 0, x + r.width * 0.22, 0);
    slope.addColorStop(0, '#000');
    slope.addColorStop(1, '#fff');
    ctx.fillStyle = slope;
    if (fade.vertical) ctx.fillRect(x, y + r.height * 0.78, r.width, r.height * 0.22);
    else ctx.fillRect(x, y, r.width * 0.22, r.height);
  });
}

/** 会动的各组现在在哪里（相对文档）。和上次画的时候不一样就要重画 */
export function reliefKey(groups, steady = false) {
  let key = steady ? 's' : '';
  groups.forEach((group, i) => {
    if (!isShown(group, steady)) return;
    const r = group.el.getBoundingClientRect();
    key += `${i}:${r.left.toFixed(1)},${(r.top + window.scrollY).toFixed(1)};`;
  });
  return key;
}
