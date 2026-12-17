import { useRef } from 'react';
import { useLiquidGlass } from './useLiquidGlass';
import './index.css';

/**
 * 液态玻璃容器：渲染 as 指定的元素，附加 .liquid-glass 外观与折射。
 */
export default function LiquidGlass({ as: Tag = 'div', className = '', bezel, scale, blur, children, ...rest }) {
  const ref = useRef(null);
  useLiquidGlass(ref, { bezel, scale, blur });
  return (
    <Tag ref={ref} className={`liquid-glass ${className}`.trim()} data-liquid-glass="" {...rest}>
      {children}
    </Tag>
  );
}
