import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { lampSource } from '../utils/lampSource';
import { playChime } from '../utils/sound';
import { readStorage, STORAGE_KEYS, writeStorage } from '../utils/storage';

const ThemeContext = createContext(null);

/**
 * 全局明暗主题 Context
 * - 优先恢复 localStorage 持久化偏好，首次访问时跟随系统 prefers-color-scheme
 * - 支持基于 View Transitions API 的圆形光晕扩散切主题（降级无损）
 * - 自动同步 html[data-theme] 属性与 PWA <meta name="theme-color"> 顶栏主题色
 */
export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.THEME, null);
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  // 同步文档主题属性、浏览器状态栏主题色与本地持久化存储
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', mode === 'dark' ? '#222326' : '#FFFFFF');
    }
    writeStorage(STORAGE_KEYS.THEME, mode);
  }, [mode]);

  const runningRef = useRef(null);

  /** 在浅色与暗色主题之间一键切换：光从吊灯散开；没有吊灯时从点击的地方散开 */
  const toggleTheme = useCallback((event) => {
    const next = mode === 'dark' ? 'light' : 'dark';
    playChime(next === 'dark');
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduced) {
      setMode(next);
      return;
    }

    // 取触发点坐标（兼容键盘回车或无事件调用）
    let x = window.innerWidth - 72;
    let y = 36;
    const lamp = lampSource();
    if (lamp) {
      ({ x, y } = lamp);
    } else if (event?.clientX || event?.clientY) {
      x = event.clientX;
      y = event.clientY;
    } else {
      const btn = document.querySelector('.theme-toggle-btn');
      if (btn) {
        const r = btn.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = r.top + r.height / 2;
      }
    }

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const root = document.documentElement;
    root.classList.add('theme-transitioning');

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        root.setAttribute('data-theme', next);
        setMode(next);
      });
    });
    runningRef.current = transition;

    transition.ready
      .then(() => {
        root.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
          },
          {
            duration: 520,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {})
      .finally(() => {
        // 光晕扩散时屏幕上是一张快照，点不到下面的东西：一按下去就让它立刻走完
        const hurry = () => transition.skipTransition();
        window.addEventListener('pointerdown', hurry);
        transition.finished.finally(() => {
          window.removeEventListener('pointerdown', hurry);
          // 连着换几次时，前一次会被打断，等最后一次走完再收尾
          if (runningRef.current === transition) root.classList.remove('theme-transitioning');
        });
      });
  }, [mode]);

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === 'dark',
      setMode,
      toggleTheme,
    }),
    [mode, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** 获取当前主题状态与切换方法 */
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme 必须在 ThemeProvider 内部使用');
  }
  return ctx;
}
