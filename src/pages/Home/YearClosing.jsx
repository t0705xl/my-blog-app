import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CITY } from '../../utils/sun';

const YearRing = lazy(() => import('../../components/YearRing'));

/**
 * 首页最后一屏：往下滚，一年的天光图跟着卷成一个环。
 * 快滚到时才加载三维代码；浏览器不支持 WebGL2 时整块不显示。
 */
export default function YearClosing({ posts, readIds, onOpen }) {
  const rootRef = useRef(null);
  const [near, setNear] = useState(false);
  const [supported, setSupported] = useState(true);
  const [spinning, setSpinning] = useState(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: '700px 0px' }
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  if (!supported) return null;
  const lit = posts.filter((p) => readIds.includes(String(p.id))).length;

  return (
    <section className="home-year" ref={rootRef} aria-labelledby="home-year-title">
      <div className="wrap home-year-inner">
        <div className="home-year-text">
          <h2 id="home-year-title">把一年卷起来</h2>
          <p>
            绕大圈走一周是 365 天，绕管子走一周是 24 小时。亮的是{CITY.name}的白天，暗的是夜里，夏天那一侧更鼓，因为太阳更高。
          </p>
          <p>
            每盏灯是一篇文章，停在写完的那一刻。{lit ? `你已经点亮了 ${lit} 盏。` : '读完一篇，就亮一盏。'}
          </p>
          <div className="home-year-actions">
            <Link to="/archive">在归档里看全年</Link>
            <button type="button" aria-pressed={!spinning} onClick={() => setSpinning((v) => !v)}>
              {spinning ? '停住不转' : '继续转'}
            </button>
          </div>
        </div>
        <div className="home-year-stage">
          {near && (
            <Suspense fallback={null}>
              <YearRing
                posts={posts}
                readIds={readIds}
                onOpen={onOpen}
                scrollRef={rootRef}
                spinning={spinning}
                onUnsupported={() => setSupported(false)}
              />
            </Suspense>
          )}
        </div>
      </div>
    </section>
  );
}
