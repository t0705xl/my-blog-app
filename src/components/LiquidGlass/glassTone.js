/**
 * 玻璃按底下的内容换深浅。
 *
 * 封面和天光图是「色块」，用 data-field 标记：
 *   data-field="slide" data-day="d,l" data-night="d,d"  —— 白天、夜里各自写明「顶栏, 翻页器」用哪种玻璃
 *   data-field="year"                                    —— 一年天光图，按日出日落线判断
 * 整块玻璃都在同一个色块上时用通透玻璃（data-tone=d 配白字、l 配黑字），否则用常规玻璃。
 */

/** 天光图元素 → 函数：给出横坐标，返回那一天日出、日落线的纵坐标（YearMap 写入） */
export const skyLines = new WeakMap();

const isDark = () => document.documentElement.dataset.theme === 'dark';

function luminance(color) {
  const v = (color.match(/[\d.]+/g) || []).map(Number);
  if (v.length < 3 || v[3] < 0.5) return null;
  const [r, g, b] = v.map((x) => {
    const c = x / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 玻璃底下是亮是暗：取六点，看那里最上面一块图形的颜色。照片按底色算 */
function brightnessUnder(field, r) {
  let total = 0;
  let n = 0;
  for (const x of [0.1, 0.5, 0.9]) {
    for (const y of [0.25, 0.75]) {
      for (const el of document.elementsFromPoint(r.left + r.width * x, r.top + r.height * y)) {
        if (!field.contains(el)) continue;
        if (el !== field && (!el.closest('.slide-art') || el.matches('.slide-art,svg,g,text,tspan,img'))) continue;
        const css = getComputedStyle(el);
        const color = el === field ? css.backgroundColor : css.fill === 'none' ? css.stroke : css.fill;
        const value = luminance(color);
        if (value === null) continue;
        total += value;
        n += 1;
        break;
      }
    }
  }
  return n ? total / n : 0;
}

/** 天光图上：落在夜里用白字，碰到白天就换成常规玻璃配黑字。深色下白天也是暗的，不用换 */
function toneOnYear(field, r) {
  const plot = field.querySelector('.year-plot');
  const line = plot && skyLines.get(plot);
  if (isDark() || !line) return 'd';
  const box = plot.getBoundingClientRect();
  const q = [0, 0.25, 0.5, 0.75, 1].map((k) => line(r.left + r.width * k - box.left));
  const aboveDay = r.bottom - 12 < box.top + Math.min(...q.map((x) => x[0])) - 7;
  const belowDay = r.top + 12 > box.top + Math.max(...q.map((x) => x[1])) + 7;
  return aboveDay || belowDay ? 'd' : '';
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

  document.querySelectorAll('[data-liquid-glass="adaptive"]').forEach((glass) => {
    const r = glass.getBoundingClientRect();
    if (!r.width) return;
    const pager = glass.classList.contains('hero-pager');
    const inHeader = Boolean(glass.closest('.site-header'));
    const thickness = pager ? 0 : inHeader ? scrolled : 1;
    const under = fields.find(
      ({ box }) => box.left <= r.left + 1 && box.right >= r.right - 1 && box.top <= r.top && box.bottom >= r.bottom
    );

    let tone = '';
    if (under) {
      const { el } = under;
      if (el.dataset.field === 'year') {
        tone = toneOnYear(el, r);
      } else {
        const pair = (isDark() ? el.dataset.night : el.dataset.day).split(',');
        tone = pair[pager && window.innerWidth > 860 ? 1 : 0];
        if (tone && thickness && !isDark()) {
          // 滚动后底下换了图形，按实际亮度定；两头留余量，免得在临界处来回跳
          const light = brightnessUnder(el, r);
          const was = glass.dataset.tone;
          if (tone === 'd') tone = light > (was === 'l' ? 0.4 : 0.45) ? 'l' : 'd';
          else tone = light < (was === 'd' ? 0.27 : 0.22) ? 'd' : 'l';
        }
      }
    }
    glass.style.setProperty('--k', thickness.toFixed(2));
    if (tone) glass.dataset.tone = tone;
    else delete glass.dataset.tone;
  });

  // 顶栏的渐隐层和玻璃换色用同一条边界，不会出现底变白了字还是白的
  const brand = header?.querySelector('.header-brand');
  header?.classList.toggle('is-over-field', Boolean(brand) && edge >= brand.getBoundingClientRect().bottom);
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
