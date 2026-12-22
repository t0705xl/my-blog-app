import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from 'antd';
import { Numerals } from '../../components/Brand';
import LiquidGlass from '../../components/LiquidGlass';
import { useGoBack } from '../../utils/navigation';
import './index.css';

/**
 * 404 未知路由兜底页面
 * 夜色里一个 404，中间的 0 是一盏没亮的灯，点一下就亮；上面压着一块可以拖着走的液态玻璃。
 */
export default function NotFound() {
  const navigate = useNavigate();
  const goBack = useGoBack();
  const lensRef = useRef(null);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const lens = lensRef.current;
    let start = null;
    let x = 0;
    let y = 0;
    const down = (e) => {
      start = { px: e.clientX - x, py: e.clientY - y };
      lens.setPointerCapture(e.pointerId);
    };
    const move = (e) => {
      if (!start) return;
      const box = lens.parentElement.getBoundingClientRect();
      x = Math.max(-box.width * 0.6, Math.min(box.width * 0.3, e.clientX - start.px));
      y = Math.max(-150, Math.min(150, e.clientY - start.py));
      lens.style.transform = `translate(${x}px, ${y}px)`;
    };
    const up = () => {
      start = null;
    };
    lens.addEventListener('pointerdown', down);
    lens.addEventListener('pointermove', move);
    lens.addEventListener('pointerup', up);
    lens.addEventListener('pointercancel', up);
    return () => {
      lens.removeEventListener('pointerdown', down);
      lens.removeEventListener('pointermove', move);
      lens.removeEventListener('pointerup', up);
      lens.removeEventListener('pointercancel', up);
    };
  }, []);

  return (
    <section className="notfound" data-field="slide" data-day="d,d" data-night="d,d">
      <div className="notfound-number" role="img" aria-label="404">
        <Numerals value="4" height={200} />
        <button
          type="button"
          className={`notfound-lamp ${lit ? 'is-on' : ''}`}
          aria-label={lit ? '关灯' : '开灯'}
          aria-pressed={lit}
          onClick={() => setLit((v) => !v)}
        />
        <Numerals value="4" height={200} />
        <LiquidGlass ref={lensRef} className="notfound-lens" bezel={34} scale={76} data-tone="d" aria-hidden="true" />
      </div>
      <h1>这一页没找到</h1>
      <p>地址可能写错了，或者文章已经删掉了。</p>
      <div className="notfound-actions">
        <Button size="large" shape="round" className="notfound-back" onClick={goBack}>
          返回上一页
        </Button>
        <Button size="large" shape="round" className="notfound-home" onClick={() => navigate('/')}>
          回到首页
        </Button>
      </div>
    </section>
  );
}
