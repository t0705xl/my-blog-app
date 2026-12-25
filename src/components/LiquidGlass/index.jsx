import { useCallback, useRef } from 'react';
import { useLiquidGlass } from './useLiquidGlass';
import './index.css';

/**
 * 液态玻璃容器：渲染 as 指定的元素，附加 .liquid-glass 外观与折射。
 * adaptive：按底下内容的明暗自动换深浅（见 glassTone.js）。
 * lens：把圆形容器当成一颗玻璃球，中间放大这么多倍。
 * 支持合并外部透传的 ref 与内部折射 ref，避免相互覆盖。
 */
export default function LiquidGlass({
  as: Tag = 'div',
  className = '',
  bezel,
  scale,
  lens,
  adaptive = false,
  ref: externalRef,
  children,
  ...rest
}) {
  const innerRef = useRef(null);
  useLiquidGlass(innerRef, { bezel, scale, lens });

  const mergedRef = useCallback(
    (node) => {
      innerRef.current = node;
      if (typeof externalRef === 'function') {
        externalRef(node);
      } else if (externalRef && typeof externalRef === 'object') {
        externalRef.current = node;
      }
    },
    [externalRef]
  );

  return (
    <Tag ref={mergedRef} className={`liquid-glass ${className}`.trim()} data-liquid-glass={adaptive ? 'adaptive' : lens ? 'lens' : ''} {...rest}>
      {children}
    </Tag>
  );
}
