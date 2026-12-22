import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { balancedBreaks, breakUnits } from '../../utils/lineBreak';
import { highlightText } from '../../utils/highlight';

let canvas = null;

/**
 * 按词断行的标题。
 * query：高亮搜索词；balance：题头大标题用，量出宽度后选最匀称的折法。
 */
export default function BreakText({ text = '', query = '', balance = false }) {
  const ref = useRef(null);
  const [cuts, setCuts] = useState(() => new Set());
  const units = useMemo(() => breakUnits(text), [text]);

  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!balance || !box) return undefined;
    const measure = () => {
      const css = getComputedStyle(box);
      canvas ||= document.createElement('canvas').getContext('2d');
      canvas.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const spacing = parseFloat(css.letterSpacing) || 0;
      const next = balancedBreaks(
        units,
        box.clientWidth * 0.985,
        (s) => canvas.measureText(s).width + s.length * spacing
      );
      setCuts((prev) => ([...prev].join() === [...next].join() ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [units, balance]);

  // 搜索词可能跨过断点，高亮时交给浏览器自己断
  if (query.trim()) return <span className="word-break">{highlightText(text, query)}</span>;

  return (
    <span className="word-break" ref={ref}>
      {units.map((unit, i) => (
        <Fragment key={i}>
          {unit}
          {i < units.length - 1 && (cuts.has(i) ? <br /> : <wbr />)}
        </Fragment>
      ))}
    </span>
  );
}
