import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from 'antd';
import BreakText from '../BreakText';
import { Numerals } from '../Brand';
import { Slide } from '../Cover';
import LiquidGlass from '../LiquidGlass';
import { refreshGlass } from '../LiquidGlass/glassTone';
import { useGlassLens } from '../LiquidGlass/useGlassLens';
import { useCarousel } from './useCarousel';
import './index.css';

const calmQuery = '(prefers-reduced-motion: reduce)';

/**
 * 首页题头：读的人最多的几篇，自动轮播，首尾相接。
 * 计时就是当前数字下面那条细线的 CSS 动画，走满了换下一张；暂停、拖动、切到后台、滚出屏幕时线停住，回来接着走。
 */
export default function HeroCarousel({ posts, onOpen }) {
  const heroRef = useRef(null);
  const [playing, setPlaying] = useState(() => !window.matchMedia(calmQuery).matches);
  const [holding, setHolding] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const moveLens = useRef(null);
  const count = posts.length;

  const handleFrame = useCallback(
    (position) => {
      // 从最后一张走向第一张时，选中块从右端滑回左端
      const lens = position > count - 1 ? (count - 1) * (count - position) : position;
      moveLens.current?.(lens);
      refreshGlass();
    },
    [count]
  );

  const { stageRef, active, dragging, next, previous, goTo, hold } = useCarousel({ count, onFrame: handleFrame });

  const { rootRef, lensRef, moveTo } = useGlassLens({
    active,
    live: true,
    onDragStart: () => setHolding(true),
    onDrag: hold,
    onPick: (i) => {
      setHolding(false);
      goTo(i);
    },
  });

  useEffect(() => {
    moveLens.current = moveTo;
    moveTo(0);
  }, [moveTo]);

  useEffect(() => {
    let inView = true;
    const sync = () => setOnScreen(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio > 0.35;
      sync();
    }, { threshold: [0, 0.35, 0.6] });
    observer.observe(heroRef.current);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const running = playing && onScreen && !dragging && !holding;

  const handleKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    if (e.key === 'ArrowRight') next();
    else previous();
  };

  // 克制的指针微视差（±7px），零 React 重渲染，减少动效模式自动跳过
  const handleParallax = (e) => {
    if (e.pointerType === 'touch' || window.matchMedia(calmQuery).matches) return;
    const el = heroRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    el.style.setProperty('--px', `${(-nx * 7).toFixed(1)}px`);
    el.style.setProperty('--py', `${(-ny * 5).toFixed(1)}px`);
  };

  const resetParallax = () => {
    const el = heroRef.current;
    if (!el) return;
    el.style.setProperty('--px', '0px');
    el.style.setProperty('--py', '0px');
  };

  return (
    <section
      ref={heroRef}
      className={`hero-carousel ${dragging ? 'is-dragging' : ''}`}
      aria-roledescription="轮播"
      aria-label="读的人最多的文章"
      data-melt=""
      onKeyDown={handleKeyDown}
      onPointerMove={handleParallax}
      onPointerLeave={resetParallax}
    >
      <div className="hero-stage" ref={stageRef}>
        {posts.map((post, i) => (
          <Slide key={post.id} post={post} inert={i !== active} aria-roledescription="一张" aria-label={`第 ${i + 1} 张，共 ${count} 张`}>
            <span className="slide-meta">
              <b>读的人最多，第 {i + 1} 名</b>
              <span className="num">{(post.views || 0).toLocaleString('en-US')} 次阅读</span>
            </span>
            <h2>
              <BreakText text={post.title} balance />
            </h2>
            <p className="slide-summary">{post.summary}</p>
            <Button size="large" shape="round" className="slide-button" onClick={() => onOpen(post.id)}>
              读这篇
            </Button>
          </Slide>
        ))}
      </div>

      {count > 1 && (
        <LiquidGlass ref={rootRef} adaptive className="glass-segment hero-pager" role="group" aria-label="切换封面文章">
          <i className="glass-lens is-live" ref={lensRef} />
          {posts.map((post, i) => (
            <button
              key={post.id}
              type="button"
              data-seg=""
              onClick={() => goTo(i)}
              aria-label={`第 ${i + 1} 名：${post.title}`}
              aria-current={i === active ? 'true' : undefined}
            >
              <Numerals value={i + 1} height={14} />
              {i === active && playing && (
                <span className="hero-timer-track" aria-hidden="true">
                  <i
                    key={active}
                    className="hero-timer"
                    style={{ animationPlayState: running ? 'running' : 'paused' }}
                    onAnimationEnd={next}
                  />
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            className="hero-play"
            onClick={() => setPlaying((v) => !v)}
            aria-label={playing ? '暂停自动播放' : '开始自动播放'}
            title={playing ? '暂停' : '播放'}
          >
            <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="currentColor">
              {playing ? <path d="M3 2h3.4v12H3zM9.6 2H13v12H9.6z" /> : <path d="M4 1.8v12.4L14 8z" />}
            </svg>
          </button>
        </LiquidGlass>
      )}
    </section>
  );
}
