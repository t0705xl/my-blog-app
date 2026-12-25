/**
 * 玻璃按底下的内容换字色。字读不读得清由折射滤镜末尾的明暗曲线保证（useLiquidGlass.js），这里只管配白字还是黑字。
 *
 * 封面和天光图是「色块」，用 data-field 标记：
 *   data-field="slide" data-day="d,l" data-night="d,d"  —— 白天、夜里各自写明「顶栏, 翻页器」用哪种玻璃；
 *                                                           写 auto 就看底下的亮暗自己定
 *   data-field="year"                                    —— 一年天光图，按日出日落线判断
 * 整块玻璃都在同一个色块上时用通透玻璃（data-tone=d 配白字、l 配黑字），否则用常规玻璃。
 */

/** 天光图元素 → 函数：给出横坐标，返回那一天日出、日落线的纵坐标（YearMap 写入） */
export const skyLines = new WeakMap();

const isDark = () => document.documentElement.dataset.theme === 'dark';

const portion = (v) => Math.min(1, Math.max(0, v));

/** 轮播动了、滚动了、换页了，都会走到这里重算玻璃；吊灯也要跟着重算影子 */
const followers = new Set();
export function followGlass(callback) {
  followers.add(callback);
  return () => followers.delete(callback);
}

/** 每块玻璃此刻在窗口里的位置：重算时量一次，吊灯逐帧照它们时不用再量 */
let panes = [];

/**
 * 吊灯照到玻璃上：离灯最近的那段边最亮，光也从那里透进去一点；对面的边有一道弱的回光。
 * 灯在哪边，高光就在哪边。power 是灯的亮度，0 就是关着。
 */
export function lightGlass({ x, y, power }) {
  panes.forEach(({ el, box }) => {
    const near = [portion((x - box.left) / box.width) * box.width, portion((y - box.top) / box.height) * box.height];
    const away = Math.hypot(x - box.left - near[0], y - box.top - near[1]);
    const strength = power * portion(1 - away / 760) ** 2;
    el.style.setProperty('--lamp-a', strength.toFixed(3));
    if (!strength) return;
    el.style.setProperty('--lamp-x', `${near[0].toFixed(1)}px`);
    el.style.setProperty('--lamp-y', `${near[1].toFixed(1)}px`);
    el.style.setProperty('--lamp-r', `${(46 + away * 0.42).toFixed(1)}px`);
  });
}

function luminance(color) {
  const v = (color.match(/[\d.]+/g) || []).map(Number);
  if (v.length < 3 || v[3] < 0.5) return null;
  const [r, g, b] = v.map((x) => {
    const c = x / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 一块东西的亮度：图形看填充色（渐变取第一个色标），卡片一类看背景色；细线和半透明的不算 */
function shade(el, css) {
  if (!(el instanceof SVGElement)) return luminance(css.backgroundColor);
  if (css.fillOpacity < 0.5 || css.opacity < 0.5) return null;
  const outline = css.fill === 'none';
  if (outline && parseFloat(css.strokeWidth) < 6) return null;
  const paint = outline ? css.stroke : css.fill;
  const gradient = paint.match(/^url\("?#(.+?)"?\)/);
  if (!gradient) return luminance(paint);
  const stop = document.getElementById(gradient[1])?.querySelector('stop');
  const { stopColor, stopOpacity } = stop ? getComputedStyle(stop) : {};
  return stopOpacity > 0.5 ? luminance(stopColor) : null;
}

/** 色块上每样东西的位置（从色块左上角算）和亮度，按先后叠放。滚动时每帧都要查，量一次用 0.4 秒 */
const surveys = new WeakMap();
function survey(field, box) {
  const last = surveys.get(field);
  const now = performance.now();
  if (last && now - last.at < 400) return last.shapes;
  const shapes = [];
  [field, ...field.querySelectorAll('*')].forEach((el) => {
    if (el.matches('svg,g,text,tspan,img,defs *') || el.closest('.liquid-glass')) return;
    const css = getComputedStyle(el);
    const value = css.visibility === 'hidden' ? null : shade(el, css);
    if (value === null) return;
    const q = el.getBoundingClientRect();
    if (!q.width || !q.height) return;
    shapes.push({
      left: q.left - box.left,
      right: q.right - box.left,
      top: q.top - box.top,
      bottom: q.bottom - box.top,
      value,
    });
  });
  surveys.set(field, { shapes, at: now });
  return shapes;
}

/** 玻璃底下平均有多亮：每隔 12 像素看一处，取那里最上面一块东西 */
function lightUnder(field, box, r) {
  const x0 = r.left - box.left;
  const y0 = r.top - box.top;
  const near = survey(field, box)
    .filter((s) => s.left < x0 + r.width && s.right > x0 && s.top < y0 + r.height && s.bottom > y0)
    .reverse();
  let total = 0;
  let n = 0;
  for (let x = x0 + 6; x < x0 + r.width; x += 12) {
    for (const k of [0.2, 0.5, 0.8]) {
      const y = y0 + r.height * k;
      const top = near.find((s) => x >= s.left && x <= s.right && y >= s.top && y <= s.bottom);
      if (!top) continue;
      total += top.value;
      n += 1;
    }
  }
  return n ? total / n : 0;
}

/** 白天底下偏暗用白字，偏亮用黑字；正在用的那种（was）多留余量，免得在临界处来回跳 */
const toneFor = (light, was) => (light < ({ d: 0.42, l: 0.22 }[was] ?? 0.3) ? 'd' : 'l');

/** 天光图上：落在夜里用白字，碰到白天就换成常规玻璃配黑字。深色下白天也是暗的，不用换 */
function overYear(field, r) {
  if (isDark() || field.querySelector('.atmos-sky,.year-ring-view')) return 'd';
  const plot = field.querySelector('.year-plot');
  const line = plot && skyLines.get(plot);
  if (!line) return 'd';
  const box = plot.getBoundingClientRect();
  const q = [0, 0.25, 0.5, 0.75, 1].map((k) => line(r.left + r.width * k - box.left));
  const gap = Math.max(
    box.top + Math.min(...q.map((x) => x[0])) - r.bottom,
    r.top - box.top - Math.max(...q.map((x) => x[1]))
  );
  return gap > -5 ? 'd' : '';
}

function update() {
  const scrolled = Math.min(1, Math.max(0, window.scrollY) / 60);
  const fields = [...document.querySelectorAll('[data-field]')].map((el) => ({
    el,
    box: el.getBoundingClientRect(),
  }));
  const header = document.querySelector('.site-header');
  const edge = fields.length ? Math.max(...fields.map((f) => f.box.bottom)) : 0;

  // 字滚到顶栏前先淡掉，只让图从玻璃底下过
  const head = document.querySelector('[data-melt]');
  if (head && edge > 0) {
    head.style.setProperty('--melt', `${edge}px`);
    head.classList.toggle('is-melting', scrolled > 0);
  }
  const labels = [...document.querySelectorAll('[data-fade-under]')].map((el) => [el, el.getBoundingClientRect().top]);
  labels.forEach(([el, top]) => {
    el.style.opacity =
      scrolled && top < 74
        ? (1 - Math.min(1, scrolled * 8) * (1 - Math.max(0, (top - 58) / 16))).toFixed(2)
        : '';
  });

  panes = [];
  document.querySelectorAll('[data-liquid-glass]:not([data-liquid-glass="lens"])').forEach((glass) => {
    const r = glass.getBoundingClientRect();
    if (!r.width) return;
    panes.push({ el: glass, box: r });
    if (glass.dataset.liquidGlass !== 'adaptive') return;
    const pager = glass.classList.contains('hero-pager');
    const inHeader = Boolean(glass.closest('.site-header'));
    const thickness = pager ? 0 : inHeader ? scrolled : 1;
    const under = fields.find(
      ({ box }) => box.left <= r.left + 1 && box.right >= r.right - 1 && box.top <= r.top && box.bottom >= r.bottom
    );

    let tone = '';
    if (under) {
      const { el, box } = under;
      if (el.dataset.field === 'year') {
        tone = overYear(el, r);
      } else {
        const pair = (isDark() ? el.dataset.night : el.dataset.day).split(',');
        tone = pair[pager && window.innerWidth > 860 ? 1 : 0];
        // 深色下一律白字；白天滚动后底下换了图形，也按实际亮度重新定
        if (tone && isDark()) tone = 'd';
        else if (tone === 'auto' || (tone && thickness)) tone = toneFor(lightUnder(el, box, r), glass.dataset.tone);
      }
    }
    glass.style.setProperty('--k', thickness.toFixed(2));
    if (tone) glass.dataset.tone = tone;
    else delete glass.dataset.tone;
  });

  // 顶栏的渐隐层和玻璃换色用同一条边界，不会出现底变白了字还是白的
  const brand = header?.querySelector('.header-brand');
  header?.classList.toggle('is-over-field', Boolean(brand) && edge >= brand.getBoundingClientRect().bottom);
  followers.forEach((follow) => follow());
}

/** 立即重算一次（轮播每一帧、换页、换主题后调用） */
export const refreshGlass = update;

/** 开始跟踪滚动和窗口变化，返回停止函数 */
export function watchGlass() {
  let frame = 0;
  const schedule = () => {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    }
  };
  update();
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
  };
}
