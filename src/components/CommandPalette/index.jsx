import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useBlog } from '../../context/BlogContext';
import { useTheme } from '../../context/ThemeContext';
import { LampIcon } from '../Brand';
import { ArchiveIcon, HomeIcon, PenIcon, PersonIcon, SearchIcon } from '../Header/icons';
import { splitKeywords, toSearchText } from '../../utils/highlight';
import { hasWords, postTexts, useSearchWords } from '../../utils/pinyin';
import { isSoundEnabled, playClick, toggleSound } from '../../utils/sound';
import { dayLabel } from '../../utils/time';
import './index.css';

/** 面板里的固定操作，也能用拼音搜 */
const ACTION_TEXTS = {
  main: ['回到首页', '归档与数据看板', '写新文章', '个人中心', '切换到浅色主题', '切换到深色主题', '关闭拾光机械微声效', '开启拾光机械微声效'],
};

/**
 * 全局命令面板（⌘K / Ctrl+K）
 * - 毫秒级模糊检索全站文章、直达核心路由、一键切换深浅主题与分类
 * - 完整键盘支持：↑ / ↓ 选择、Enter 执行、Esc 关闭
 */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [soundOn, setSoundOn] = useState(isSoundEnabled);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const { posts, allCategories } = useBlog();
  const { isDark, toggleTheme } = useTheme();

  const close = useCallback(() => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
  }, []);

  const openPanel = useCallback(() => {
    setOpen(true);
    setActiveIndex(0);
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
        setActiveIndex(0);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        close();
      }
    };
    const onSoundChange = (e) => setSoundOn(Boolean(e.detail));
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('shiguang:open-cmd', openPanel);
    window.addEventListener('shiguang:sound-change', onSoundChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('shiguang:open-cmd', openPanel);
      window.removeEventListener('shiguang:sound-change', onSoundChange);
    };
  }, [open, close, openPanel]);

  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const sources = useMemo(() => [ACTION_TEXTS, { main: allCategories }, ...posts.map(postTexts)], [posts, allCategories]);
  const words = useSearchWords(query, sources);

  const items = useMemo(() => {
    const kws = splitKeywords(query);
    const matches = (text) => hasWords(text.toLowerCase(), words);

    const postItems = posts
      .filter((p) =>
        matches([p.title, p.summary, p.category, p.author, ...(p.tags || []), toSearchText(p.content)].join(' '))
      )
      .slice(0, kws.length ? 8 : 5)
      .map((p) => ({
        id: `post-${p.id}`,
        group: kws.length ? '匹配文章' : '精选文章',
        title: p.title,
        meta: `${p.category || '随笔'} · ${dayLabel(p.date)}`,
        badge: `${(p.views || 0).toLocaleString('en-US')} 阅读`,
        action: () => navigate(`/post/${p.id}`),
      }));

    const navActions = [
      { id: 'nav-home', group: '导航与操作', title: '回到首页', meta: '/', icon: <HomeIcon />, action: () => navigate('/') },
      { id: 'nav-archive', group: '导航与操作', title: '归档与数据看板', meta: '/archive', icon: <ArchiveIcon />, action: () => navigate('/archive') },
      { id: 'nav-write', group: '导航与操作', title: '写新文章', meta: '/write', icon: <PenIcon />, action: () => navigate('/write') },
      { id: 'nav-about', group: '导航与操作', title: '个人中心', meta: '/about', icon: <PersonIcon />, action: () => navigate('/about') },
      {
        id: 'act-theme',
        group: '导航与操作',
        title: isDark ? '切换到浅色主题' : '切换到深色主题',
        meta: '光晕扩散切换',
        icon: <LampIcon />,
        action: () => toggleTheme(),
      },
      {
        id: 'act-sound',
        group: '导航与操作',
        title: soundOn ? '关闭拾光机械微声效' : '开启拾光机械微声效',
        meta: soundOn ? '当前已开启 · Web Audio 实时合成' : '默认静音 · 表冠刻度与触感声效',
        badge: soundOn ? '开' : '关',
        action: () => setSoundOn(toggleSound()),
      },
    ].filter((a) => matches(`${a.title} ${a.meta}`));

    const catActions = kws.length
      ? allCategories
          .filter((c) => matches(c))
          .map((c) => ({
            id: `cat-${c}`,
            group: '按分类筛选',
            title: `浏览「${c}」分类`,
            meta: '首页筛选视图',
            action: () => navigate(`/?category=${encodeURIComponent(c)}`),
          }))
      : [];

    return [...postItems, ...navActions, ...catActions];
  }, [posts, allCategories, query, words, isDark, soundOn, navigate, toggleTheme]);

  const safeIndex = Math.min(activeIndex, Math.max(0, items.length - 1));

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector('[data-active="true"]');
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [safeIndex, open]);

  const run = (item) => {
    if (!item) return;
    if (item.id !== 'act-theme' && item.id !== 'act-sound') playClick();
    close();
    item.action();
  };

  const handleInputKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[safeIndex]) {
      e.preventDefault();
      run(items[safeIndex]);
    }
  };

  if (!open) return null;

  let lastGroup = '';

  return createPortal(
    <div
      className="cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="快速命令与搜索"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="cmd-panel frost">
        <div className="cmd-head">
          <SearchIcon />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="搜文章、跳页面，拼音也行，例如 wuhan"
            aria-label="命令面板搜索框"
          />
          <button type="button" className="cmd-esc" onClick={close}>
            ESC
          </button>
        </div>

        <div className="cmd-list" ref={listRef} role="listbox">
          {items.length === 0 ? (
            <div className="cmd-empty">没有找到与「{query}」相关的文章或操作</div>
          ) : (
            items.map((item, idx) => {
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const isActive = idx === safeIndex;
              return (
                <div key={item.id}>
                  {showGroup && <div className="cmd-group">{item.group}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    data-active={isActive ? 'true' : undefined}
                    className={`cmd-item ${isActive ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => run(item)}
                  >
                    {item.icon && <span className="cmd-icon">{item.icon}</span>}
                    <span className="cmd-main">
                      <span className="cmd-title">{item.title}</span>
                      <span className="cmd-meta">{item.meta}</span>
                    </span>
                    {item.badge && <span className="cmd-badge num">{item.badge}</span>}
                    <span className="cmd-enter" aria-hidden="true">
                      ↵
                    </span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="cmd-foot" aria-hidden="true">
          <span>↑↓ 选择</span>
          <span>↵ 打开</span>
          <span>ESC 关闭</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
