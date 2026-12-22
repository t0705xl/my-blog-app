/**
 * 天光图上的标注自己找空位：先试竖线左边，再试右边；从中间往上下挪，
 * 躲开圆点和别的字，也不压到晨昏线。放不下就去掉第二行，再放不下就不显示。
 */
export function placeMarks(plot, skyLine) {
  const width = plot.clientWidth;
  const taken = [...plot.querySelectorAll('.year-dot')].map((el) => {
    const r = 13;
    return [el.offsetLeft - r, el.offsetTop - r, el.offsetLeft + r, el.offsetTop + r];
  });
  const noon = plot.querySelector('.year-noon');
  if (noon) taken.push([0, noon.offsetTop - 12, noon.offsetWidth + 10, noon.offsetTop + 12]);
  const isFree = (r) => !taken.some((o) => o[0] < r[2] && o[2] > r[0] && o[1] < r[3] && o[3] > r[1]);

  plot.querySelectorAll('.year-mark').forEach((mark) => {
    const main = mark.querySelector('p');
    const small = [...mark.querySelectorAll('small')];
    const x = mark.offsetLeft;
    const top = mark.offsetTop;
    const height = mark.offsetHeight;
    const smallW = Math.max(0, ...small.map((el) => el.offsetWidth));
    const smallH = small[0]?.offsetHeight || 0;

    const attempt = (onLeft, withSmall) => {
      const w = main.offsetWidth;
      const h = main.offsetHeight;
      const left = (size) => (onLeft ? x - 12 - size : x + 13.5);
      const far = (size) => (onLeft ? x - 12 - size : x + 13.5 + size);
      const reach = far(Math.max(w, withSmall ? smallW : 0));
      if (reach < 4 || reach > width - 4) return null;

      const [riseAtSmall, setAtSmall] = skyLine(far(smallW));
      const up = Math.max(6, riseAtSmall - top + 5);
      const down = Math.max(6, top + height - setAtSmall + 5);
      const smallBoxes = withSmall
        ? [
            [left(smallW), top + up, left(smallW) + smallW, top + up + smallH],
            [left(smallW), top + height - down - smallH, left(smallW) + smallW, top + height - down],
          ]
        : [];
      if (!smallBoxes.every(isFree)) return null;

      const [rise, set] = skyLine(far(w));
      const low = Math.max(withSmall ? up + smallH + 4 : 8, rise - top + 6);
      const high = Math.min(withSmall ? height - down - smallH - 4 : height - 8, set - top - 6) - h;
      if (high < low) return null;
      const middle = Math.max(low, Math.min(high, (height - h) / 2));
      for (let shift = 0; shift < height; shift += 4) {
        for (const y of [middle - shift, middle + shift]) {
          const box = [left(w), top + y, left(w) + w, top + y + h];
          if (y >= low && y <= high && isFree(box)) {
            return { onLeft, y, up, down, withSmall, boxes: [box, ...smallBoxes] };
          }
        }
      }
      return null;
    };

    let spot = null;
    for (const short of [false, true]) {
      mark.classList.toggle('is-short', short);
      for (const withSmall of small.length ? [true, false] : [false]) {
        for (const onLeft of [true, false]) spot ||= attempt(onLeft, withSmall);
      }
      if (spot) break;
    }

    mark.classList.toggle('is-right', Boolean(spot) && !spot.onLeft);
    main.style.visibility = spot ? '' : 'hidden';
    small.forEach((el) => {
      el.style.visibility = spot?.withSmall ? '' : 'hidden';
    });
    if (!spot) return;
    main.style.top = `${spot.y}px`;
    if (spot.withSmall) {
      small[0].style.top = `${spot.up}px`;
      small[1].style.bottom = `${spot.down}px`;
    }
    taken.push(...spot.boxes.map((r) => [r[0] - 6, r[1] - 4, r[2] + 6, r[3] + 4]));
  });
}

/** 月份放不下就隔几个写一个；年份不伸出窗口，两个年份太近就只写后一个 */
export function placeMonths(axis) {
  const width = axis.clientWidth;
  const months = [...axis.children];
  const room = window.innerWidth > 600 ? 40 : 22;
  const step = [1, 2, 3, 6].find((n) => (width / months.length) * n >= room) || 12;
  months.forEach((el) => {
    el.style.visibility = (Number(el.dataset.month) - 1) % step ? 'hidden' : '';
  });
  const years = months
    .map((el) => [el, el.querySelector('em')])
    .filter(([, year]) => year)
    .map(([el, year]) => {
      const w = year.offsetWidth;
      const wanted = el.offsetLeft + el.offsetWidth / 2 - w / 2;
      return { year, w, wanted, x: Math.max(5, Math.min(width - 5 - w, wanted)) };
    });
  years.forEach(({ year, w, wanted, x }, i) => {
    year.style.setProperty('--shift', `${x - wanted}px`);
    year.style.visibility = years[i + 1] && years[i + 1].x < x + w + 6 ? 'hidden' : 'visible';
  });
}
