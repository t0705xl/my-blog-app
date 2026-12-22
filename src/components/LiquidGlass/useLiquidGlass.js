/**
 * 液态玻璃折射 hook：Chromium 上按元素尺寸生成边缘位移贴图，写入 backdrop-filter: url(#filter)。
 * 其他浏览器或「减少透明度」时什么都不做，交给 CSS 的普通磨砂回退。
 */
import { useLayoutEffect } from 'react';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAP_CACHE_LIMIT = 48;
const mapCache = new Map();
let defsNode = null;
let filterSeq = 0;

function supportsRefractEnv() {
  if (typeof window === 'undefined' || !window.chrome) return false;
  // iOS 上的 Chrome / Edge 是 WebKit 内核，可能带 window.chrome 却渲染不了 SVG 背景滤镜；UA 中须有 Chrome/ 版本号
  if (!/Chrome\/\d/.test(navigator.userAgent || '')) return false;
  if (!window.CSS?.supports?.('backdrop-filter', 'blur(1px)')) return false;
  return true;
}

function isReducedTransparency() {
  return Boolean(window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches);
}

function getDefs() {
  if (defsNode?.isConnected) return defsNode;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.style.pointerEvents = 'none';
  defsNode = document.createElementNS(SVG_NS, 'defs');
  // 模糊会把元素外当成透明，边缘变半透明而漏出底下的原文；链尾用这个滤镜把不透明度补回 1
  defsNode.innerHTML =
    '<filter id="liquid-glass-opaque" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">' +
    '<feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 0 1"/></filter>';
  svg.appendChild(defsNode);
  document.body.appendChild(svg);
  return defsNode;
}

// 圆角矩形的有向距离场：内部为负
function sdRoundRect(px, py, hw, hh, r) {
  const qx = Math.abs(px) - (hw - r);
  const qy = Math.abs(py) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// R/G 通道编码位移（128 为零）：边缘带内沿法线向内取样，强度 (1 - d/band)^2
function buildMap(w, h, r, band) {
  const key = `${w}x${h}r${r}b${band}`;
  if (mapCache.has(key)) return mapCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const hw = w / 2;
  const hh = h / 2;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const px = x + 0.5 - hw;
      const py = y + 0.5 - hh;
      const inside = -sdRoundRect(px, py, hw, hh, r);
      let dx = 0;
      let dy = 0;
      if (inside > 0 && inside < band) {
        const gx = sdRoundRect(px + 1, py, hw, hh, r) - sdRoundRect(px - 1, py, hw, hh, r);
        const gy = sdRoundRect(px, py + 1, hw, hh, r) - sdRoundRect(px, py - 1, hw, hh, r);
        const len = Math.hypot(gx, gy) || 1;
        const k = (1 - inside / band) ** 2;
        dx = (-gx / len) * k;
        dy = (-gy / len) * k;
      }
      const i = (y * w + x) * 4;
      data[i] = 128 + dx * 127;
      data[i + 1] = 128 + dy * 127;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL();
  if (mapCache.size >= MAP_CACHE_LIMIT) mapCache.delete(mapCache.keys().next().value);
  mapCache.set(key, url);
  return url;
}

export function useLiquidGlass(ref, { bezel = 20, scale = 58 } = {}) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !supportsRefractEnv()) return undefined;

    let filter = null;
    let observer = null;

    const teardown = () => {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (filter) {
        filter.remove();
        filter = null;
      }
      el.style.backdropFilter = '';
    };

    const setup = () => {
      teardown();
      if (isReducedTransparency()) return;

      filterSeq += 1;
      const id = `liquid-glass-${filterSeq}`;
      filter = document.createElementNS(SVG_NS, 'filter');
      const image = document.createElementNS(SVG_NS, 'feImage');
      const displace = document.createElementNS(SVG_NS, 'feDisplacementMap');
      filter.setAttribute('id', id);
      filter.setAttribute('x', '0');
      filter.setAttribute('y', '0');
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('primitiveUnits', 'userSpaceOnUse');
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      image.setAttribute('x', '0');
      image.setAttribute('y', '0');
      image.setAttribute('preserveAspectRatio', 'none');
      image.setAttribute('result', 'map');
      displace.setAttribute('in', 'SourceGraphic');
      displace.setAttribute('in2', 'map');
      displace.setAttribute('xChannelSelector', 'R');
      displace.setAttribute('yChannelSelector', 'G');
      filter.appendChild(image);
      filter.appendChild(displace);
      getDefs().appendChild(filter);

      const apply = () => {
        if (!filter) return;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (!w || !h) return;
        const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
        const band = Math.round(Math.min(bezel, h * 0.42, w * 0.42));
        filter.setAttribute('width', String(w));
        filter.setAttribute('height', String(h));
        image.setAttribute('width', String(w));
        image.setAttribute('height', String(h));
        const href = buildMap(w, h, radius, band);
        image.setAttribute('href', href);
        displace.setAttribute('scale', String(scale));
        // 模糊、饱和、明暗都读 CSS 变量，由 data-tone 决定
        const paint = (nudge) => {
          el.style.backdropFilter =
            `url(#${id}) blur(calc(var(--glass-blur) + ${nudge}px)) saturate(var(--glass-sat)) ` +
            'brightness(var(--glass-bright)) url(#liquid-glass-opaque)';
        };
        paint(0);
        // 位移图是异步解码的，好了以后改一下数值促使重绘，否则首屏可能没有折射
        const probe = new Image();
        probe.src = href;
        probe
          .decode()
          .catch(() => {})
          .then(() => setTimeout(() => filter?.id === id && paint(0.01), 80));
      };

      apply();
      observer = new ResizeObserver(apply);
      observer.observe(el);
    };

    setup();

    // 动态响应系统「减少透明度」无障碍设置切换
    const mql = window.matchMedia?.('(prefers-reduced-transparency: reduce)');
    const onPrefChange = () => setup();
    mql?.addEventListener?.('change', onPrefChange);

    return () => {
      mql?.removeEventListener?.('change', onPrefChange);
      teardown();
    };
  }, [ref, bezel, scale]);
}
