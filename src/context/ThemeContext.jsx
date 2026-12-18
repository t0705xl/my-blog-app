import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { readStorage, STORAGE_KEYS, writeStorage } from '../utils/storage';

const ThemeContext = createContext(null);

/**
 * 全局明暗主题 Context
 * - 优先恢复 localStorage 持久化偏好，首次访问时跟随系统 prefers-color-scheme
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
      metaTheme.setAttribute('content', mode === 'dark' ? '#0F1012' : '#F5F3EE');
    }
    writeStorage(STORAGE_KEYS.THEME, mode);
  }, [mode]);

  /** 在浅色与暗色主题之间一键切换 */
  const toggleTheme = () => {
    setMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const value = useMemo(
    () => ({
      mode,
      isDark: mode === 'dark',
      setMode,
      toggleTheme,
    }),
    [mode]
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
