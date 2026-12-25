/**
 * 顶栏后面有一层遮雾，正文滚到那里渐渐看不见。在每块玻璃的位置给它开一个同样形状的口：
 * 雾里只有玻璃是通的，正文从底下经过时看得见，在边缘被折弯。
 * 只在玻璃的大小或窗口变化时重画。返回停止函数。
 */
export function cutVeil(header) {
  const panes = [...header.querySelectorAll('.liquid-glass')];

  const cut = () => {
    const holes = panes
      .filter((el) => el.offsetWidth)
      .map((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return `<rect x='${left + 0.5}' y='${top + 0.5}' width='${width - 1}' height='${height - 1}' rx='${height / 2}'/>`;
      });
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${header.offsetWidth}' height='${header.offsetHeight}'>${holes.join('')}</svg>`;
    header.style.setProperty('--holes', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  };

  const observer = new ResizeObserver(cut);
  [header, ...panes].forEach((el) => observer.observe(el));
  return () => observer.disconnect();
}
