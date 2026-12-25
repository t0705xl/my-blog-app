import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Empty, Input, Pagination, Select } from 'antd';
import HeroCarousel from '../../components/HeroCarousel';
import PostCard from '../../components/PostCard';
import SkyBand from '../../components/SkyBand';
import { SearchIcon } from '../../components/Header/icons';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { parseDateTime, toSearchText } from '../../utils/highlight';
import { hasWords, postTexts, useSearchWords } from '../../utils/pinyin';
import { loadPostDetail, useOpenPost } from '../../utils/navigation';
import { playClick } from '../../utils/sound';
import { readStorage, STORAGE_KEYS, writeStorage } from '../../utils/storage';
import { greetingWord, shortName } from '../../utils/time';
import { useListState } from './useListState';
import YearClosing from './YearClosing';
import './index.css';

const PAGE_SIZE = 5;

const SORT_OPTIONS = [
  { value: 'newest', label: '最新发布' },
  { value: 'oldest', label: '最早发布' },
  { value: 'views', label: '最多阅读' },
  { value: 'likes', label: '最多点赞' },
];

/**
 * 博客首页（/）
 * - 顶部是读的人最多的四篇，自动轮播；下沿一条天光带，灯停在武汉现在的时刻
 * - 问候语、全站数字、写文章与归档入口
 * - 空格多词全文检索、分类与多标签交叉筛选、多维排序、搜索历史、分页
 * - 侧栏：热门阅读榜、分类、标签云
 */
export default function Home() {
  const navigate = useNavigate();
  const location = useLocation();
  const openPost = useOpenPost();
  const { posts, allCategories, allTags, readPostIds } = useBlog();
  const { isAuthenticated, currentUser } = useAuth();
  const { search, category, tags, sort, page, change, reset } = useListState();
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const cardRectsRef = useRef(new Map());
  const [searchHistory, setSearchHistory] = useState(() =>
    readStorage(STORAGE_KEYS.SEARCH_HISTORY, ['React 19', '武汉', 'PWA'])
  );

  // 空闲时先把文章页代码取来，点开封面时不用等
  useEffect(() => {
    const timer = setTimeout(() => loadPostDetail().catch(() => {}), 1200);
    return () => clearTimeout(timer);
  }, []);

  // 从导航的搜索按钮过来：滚到搜索框并聚焦
  const focusSearch = location.state?.focusSearch;
  useEffect(() => {
    // 刷新页面时历史记录里还留着旧的标记，不再聚焦
    if (!focusSearch || Date.now() - focusSearch > 3000) return undefined;
    const timer = setTimeout(() => {
      searchRef.current?.focus({ preventScroll: true });
      searchRef.current?.input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 60);
    return () => clearTimeout(timer);
  }, [focusSearch]);

  /** 记录搜索历史 */
  const rememberTerm = (value) => {
    const term = value.trim();
    if (!term) return;
    setSearchHistory((prev) => {
      const next = [term, ...prev.filter((item) => item !== term)].slice(0, 6);
      writeStorage(STORAGE_KEYS.SEARCH_HISTORY, next);
      return next;
    });
  };

  const submitSearch = (value) => {
    change({ search: value });
    rememberTerm(value);
  };

  const toggleTag = (tag) => {
    playClick();
    change((prev) => ({ tags: prev.tags.includes(tag) ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag] }));
  };

  const pickCategory = (value) => {
    playClick();
    change((prev) => ({ category: prev.category === value ? 'ALL' : value }));
  };

  // 每篇可搜索的文字：标题、摘要、正文（含代码）、作者、分类、标签
  const searchIndex = useMemo(
    () =>
      new Map(
        posts.map((p) => [
          p.id,
          [p.title, p.summary, toSearchText(p.content), p.author, p.category, ...(p.tags || [])].join(' ').toLowerCase(),
        ])
      ),
    [posts]
  );

  // 关键词是拼音时，连同它对应的汉字一起搜
  const pinyinSources = useMemo(() => posts.map(postTexts), [posts]);
  const words = useSearchWords(search, pinyinSources);

  const filteredPosts = useMemo(() => {
    return posts
      .filter(
        (p) =>
          (category === 'ALL' || p.category === category) &&
          tags.every((t) => (p.tags || []).includes(t)) &&
          hasWords(searchIndex.get(p.id), words)
      )
      .sort((a, b) => {
        if (sort === 'oldest') return parseDateTime(a.date) - parseDateTime(b.date);
        if (sort === 'views') return (b.views || 0) - (a.views || 0);
        if (sort === 'likes') return (b.likes || 0) - (a.likes || 0);
        return parseDateTime(b.date) - parseDateTime(a.date);
      });
  }, [posts, searchIndex, words, category, tags, sort]);

  // 删除文章后页码可能超出，退到最后一页
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filteredPosts.length / PAGE_SIZE)));
  const visiblePosts = filteredPosts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const visibleOrderKey = visiblePosts.map((p) => p.id).join(',');

  // FLIP 物理平滑列表重排：筛选、排序切换时让保留的文章卡片丝滑挪移到新位置
  useLayoutEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const prevRects = cardRectsRef.current;
    const nextRects = new Map();
    const cards = container.querySelectorAll('.post-card[data-post-id]');

    cards.forEach((el) => {
      const id = el.dataset.postId;
      const rect = el.getBoundingClientRect();
      nextRects.set(id, rect.top);
      if (reduced || prevRects.size === 0) return;
      const oldTop = prevRects.get(id);
      if (oldTop === undefined) {
        el.animate(
          [
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      } else {
        const dy = oldTop - rect.top;
        if (Math.abs(dy) > 2 && Math.abs(dy) < 900) {
          el.animate(
            [{ transform: `translateY(${dy}px)` }, { transform: 'none' }],
            { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
      }
    });

    cardRectsRef.current = nextRects;
  }, [visibleOrderKey]);

  const categoryCounts = useMemo(() => {
    const map = {};
    posts.forEach((p) => {
      map[p.category] = (map[p.category] || 0) + 1;
    });
    return map;
  }, [posts]);

  const totalViews = useMemo(() => posts.reduce((sum, p) => sum + (p.views || 0), 0), [posts]);
  const hotPosts = useMemo(() => [...posts].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 4), [posts]);

  const term = search.trim();
  const isFiltered = Boolean(term) || category !== 'ALL' || tags.length > 0 || sort !== 'newest';
  const conditions = [term && `“${term}”`, category !== 'ALL' && category, ...tags].filter(Boolean).join('、');
  const displayName = shortName(currentUser?.profile?.name || currentUser?.username);

  let listTitle = '最近写的';
  if (isFiltered) listTitle = '找到的文章';
  else if (currentPage > 1) listTitle = '更早的文章';

  return (
    <>
      {hotPosts.length > 0 ? (
        <HeroCarousel key={hotPosts.map((p) => p.id).join()} posts={hotPosts} onOpen={openPost} />
      ) : (
        <div className="home-no-hero" />
      )}
      <SkyBand />

      <div className="wrap">
        <header className="home-hello">
          <div>
            <h1>{isAuthenticated ? `${greetingWord()}，${displayName}` : `${greetingWord()}，这里是拾光博客`}</h1>
            <p className="num">
              <b>{posts.length}</b> 篇文章，<b>{Object.keys(categoryCounts).length}</b> 个分类，被读过{' '}
              <b>{totalViews.toLocaleString('en-US')}</b> 次。
            </p>
          </div>
          <div className="home-hello-actions">
            <Button type="primary" size="large" shape="round" onClick={() => navigate('/write')}>
              写文章
            </Button>
            <Button size="large" shape="round" onClick={() => navigate('/archive')}>
              归档与统计
            </Button>
          </div>
        </header>

        {/* 全文搜索与筛选工具条 */}
        <div className="home-find" role="search">
          <Input
            ref={searchRef}
            size="large"
            allowClear
            className="home-search"
            prefix={<SearchIcon />}
            suffix={
              <button
                type="button"
                className="home-kbd-btn"
                title="打开快速命令面板（Ctrl+K / ⌘K）"
                onClick={() => window.dispatchEvent(new CustomEvent('shiguang:open-cmd'))}
              >
                ⌘K
              </button>
            }
            value={search}
            onChange={(e) => change({ search: e.target.value })}
            onPressEnter={(e) => submitSearch(e.target.value)}
            onBlur={(e) => rememberTerm(e.target.value)}
            placeholder="标题、正文、标签或拼音，用空格隔开多个词"
            aria-label="搜索文章"
            enterKeyHint="search"
          />
          <Select
            size="large"
            className="home-select"
            value={category}
            onChange={(value) => change({ category: value })}
            aria-label="按分类筛选"
            options={[
              { value: 'ALL', label: '全部分类' },
              ...allCategories.map((c) => ({ value: c, label: `${c}（${categoryCounts[c] || 0}）` })),
            ]}
          />
          <Select
            size="large"
            className="home-select"
            value={sort}
            onChange={(value) => change({ sort: value })}
            aria-label="排序方式"
            options={SORT_OPTIONS}
          />
        </div>

        <div className="home-recent">
          {isFiltered ? (
            <>
              <span>{conditions || '已改变排序'}</span>
              <button type="button" className="text-link" onClick={reset}>
                清除筛选
              </button>
            </>
          ) : (
            <>
              <span>最近搜过</span>
              {searchHistory.map((item) => (
                <button key={item} type="button" className="home-recent-term" onClick={() => submitSearch(item)}>
                  {item}
                </button>
              ))}
            </>
          )}
        </div>

        <div className="home-columns">
          <section ref={listRef} className="home-list">
            <div className="home-list-head">
              <h2>{listTitle}</h2>
              <span className="num" role="status">
                共 {filteredPosts.length} 篇
              </span>
            </div>

            {visiblePosts.map((post, i) => (
              <PostCard
                key={post.id}
                post={post}
                index={i}
                featured={!isFiltered && currentPage === 1 && i === 0}
                read={readPostIds.includes(String(post.id))}
                searchQuery={search}
                highlight={words.flat().join(' ')}
                onTagClick={toggleTag}
                onCategoryClick={pickCategory}
              />
            ))}

            {visiblePosts.length > 0 ? (
              <Pagination
                className="home-pagination"
                current={currentPage}
                pageSize={PAGE_SIZE}
                total={filteredPosts.length}
                hideOnSinglePage
                showSizeChanger={false}
                onChange={(next) => {
                  change({ page: next });
                  listRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
                }}
              />
            ) : (
              <Empty className="home-empty" image={null} description="没有符合条件的文章，换个词试试。">
                {isFiltered ? (
                  <Button shape="round" onClick={reset}>
                    清除筛选
                  </Button>
                ) : (
                  <Button shape="round" onClick={() => navigate('/write')}>
                    写第一篇
                  </Button>
                )}
              </Empty>
            )}
          </section>

          <aside className="home-side">
            <section>
              <h2>读的人最多</h2>
              <ol className="home-hot">
                {hotPosts.map((post, i) => (
                  <li key={post.id}>
                    <button type="button" onClick={() => openPost(post.id)}>
                      <span className="home-hot-rank num" aria-hidden="true">
                        0{i + 1}
                      </span>
                      <span className="home-hot-text">
                        {post.title}
                        <small className="num">{(post.views || 0).toLocaleString('en-US')} 次阅读</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h2>分类</h2>
              <div className="home-cat-list">
                {allCategories.map((c, i) => (
                  <button
                    key={c}
                    type="button"
                    className="home-category"
                    aria-pressed={category === c}
                    onClick={() => pickCategory(c)}
                  >
                    <span className="home-cat-name">
                      <i className="home-cat-dot" style={{ background: `var(--c${i % 6})` }} aria-hidden="true" />
                      {c}
                    </span>
                    <span className="home-cat-count num">{categoryCounts[c] || 0}</span>
                  </button>
                ))}
              </div>
            </section>

            <section>
              <h2>标签</h2>
              <div className="home-tags">
                {allTags.map(({ name, count }) => (
                  <button key={name} type="button" aria-pressed={tags.includes(name)} onClick={() => toggleTag(name)}>
                    {name}
                    <small className="num">{count}</small>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>

      {!isFiltered && <YearClosing posts={posts} readIds={readPostIds} onOpen={openPost} />}
    </>
  );
}
