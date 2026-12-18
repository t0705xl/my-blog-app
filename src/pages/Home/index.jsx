import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Card, Col, Empty, Input, Pagination, Row, Select, Statistic, Tag } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import LiquidGlass from '../../components/LiquidGlass';
import PageHero from '../../components/PageHero';
import PostCard from '../../components/PostCard';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { parseDateTime, stripMarkdown } from '../../utils/highlight';
import { readStorage, STORAGE_KEYS, writeStorage } from '../../utils/storage';
import './index.css';

const PAGE_SIZE = 5;
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

const SORT_OPTIONS = [
  { value: 'newest', label: '最新发布' },
  { value: 'oldest', label: '最早发布' },
  { value: 'views', label: '最多阅读' },
  { value: 'likes', label: '最多点赞' },
];

/** 根据当前小时数生成对应时段问候语 */
function greetingWord(hour) {
  if (hour >= 5 && hour < 11) return '早上好';
  if (hour >= 11 && hour < 18) return '下午好';
  return '晚上好';
}

/**
 * 博客首页（/）
 * - 顶部全幅日落/夜色题图区展示问候语、全站核心指标与创作/归档入口
 * - 内容区支持空格多词全文检索、分类与多标签交叉筛选、多维排序、搜索历史、分页与侧栏热门阅读榜
 */
export default function Home() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { posts, allCategories, allTags } = useBlog();
  const { isAuthenticated, currentUser } = useAuth();

  // 支持从文章详情页点击分类或标签跳转回首页时自动带入初始筛选条件
  const searchKey = searchParams.toString();
  const [prevSearchKey, setPrevSearchKey] = useState(searchKey);
  const [searchInput, setSearchInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get('category') || 'ALL');
  const [selectedTags, setSelectedTags] = useState(() => {
    const tag = searchParams.get('tag');
    return tag ? [tag] : [];
  });
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);

  // URL 查询参数变化（如浏览器前进/后退）时同步筛选态，避免在 useEffect 中触发级联渲染
  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    const paramCat = searchParams.get('category');
    const paramTag = searchParams.get('tag');
    if (paramCat) setSelectedCategory(paramCat);
    if (paramTag) setSelectedTags([paramTag]);
    setCurrentPage(1);
  }
  // 进入页面时的时间，用于问候语与日期行（只取一次，避免渲染中调用 Date）
  const [now] = useState(() => new Date());
  const [searchHistory, setSearchHistory] = useState(() =>
    readStorage(STORAGE_KEYS.SEARCH_HISTORY, ['React 19', '武汉', 'PWA'])
  );

  // 记录搜索历史
  const recordSearchTerm = (raw) => {
    const term = (raw || '').trim();
    if (!term) return;
    setSearchHistory((prev) => {
      const next = [term, ...prev.filter((item) => item !== term)].slice(0, 6);
      writeStorage(STORAGE_KEYS.SEARCH_HISTORY, next);
      return next;
    });
  };

  const handleSearchChange = (value) => {
    setSearchInput(value);
    setCurrentPage(1);
  };

  const handleSearchSubmit = (value) => {
    setSearchInput(value);
    setCurrentPage(1);
    recordSearchTerm(value);
  };

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
    setCurrentPage(1);
    if (searchParams.has('category')) {
      const next = new URLSearchParams(searchParams);
      if (category === 'ALL') next.delete('category');
      else next.set('category', category);
      setSearchParams(next, { replace: true });
    }
  };

  const handleToggleTag = (tag) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]));
    setCurrentPage(1);
    if (searchParams.has('tag')) {
      const next = new URLSearchParams(searchParams);
      next.delete('tag');
      setSearchParams(next, { replace: true });
    }
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSelectedCategory('ALL');
    setSelectedTags([]);
    setSortBy('newest');
    setCurrentPage(1);
    if (searchParams.size > 0) {
      setSearchParams({}, { replace: true });
    }
  };

  // 全文检索（标题、摘要、Markdown 清洗后的正文、作者、分类、标签）+ 多维筛选 + 排序
  const filteredPosts = useMemo(() => {
    const keywords = searchInput.trim().toLowerCase().split(/\s+/).filter(Boolean);

    const matched = posts.filter((post) => {
      if (selectedCategory !== 'ALL' && post.category !== selectedCategory) {
        return false;
      }

      if (selectedTags.length > 0) {
        const postTags = post.tags || [];
        const hasAllTags = selectedTags.every((t) => postTags.includes(t));
        if (!hasAllTags) return false;
      }

      if (keywords.length > 0) {
        const searchable = [
          post.title,
          post.summary,
          stripMarkdown(post.content),
          post.author,
          post.category,
          ...(post.tags || []),
        ]
          .join(' ')
          .toLowerCase();
        return keywords.every((kw) => searchable.includes(kw));
      }

      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'oldest') return parseDateTime(a.date) - parseDateTime(b.date);
      if (sortBy === 'views') return (b.views || 0) - (a.views || 0);
      if (sortBy === 'likes') return (b.likes || 0) - (a.likes || 0);
      return parseDateTime(b.date) - parseDateTime(a.date);
    });
  }, [posts, searchInput, selectedCategory, selectedTags, sortBy]);

  // 统计全站文章累计阅读量
  const totalViews = useMemo(() => posts.reduce((sum, p) => sum + (p.views || 0), 0), [posts]);

  const hasActiveFilters =
    Boolean(searchInput.trim()) || selectedCategory !== 'ALL' || selectedTags.length > 0 || sortBy !== 'newest';

  // 按当前页码切片输出本页文章列表
  const paginatedPosts = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredPosts.slice(start, start + PAGE_SIZE);
  }, [filteredPosts, currentPage]);

  // 统计各分类文章篇数，供筛选下拉框与右侧分类列表复用
  const categoryCountMap = useMemo(() => {
    const map = {};
    posts.forEach((p) => {
      const cat = p.category || '未分类';
      map[cat] = (map[cat] || 0) + 1;
    });
    return map;
  }, [posts]);

  // 按浏览量倒序提取热门阅读榜前 4 篇
  const hotPosts = useMemo(() => [...posts].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 4), [posts]);

  const dateLine = `${now.getMonth() + 1} 月 ${now.getDate()} 日 · 星期${WEEKDAYS[now.getDay()]}`;
  const displayName = currentUser?.profile?.name || currentUser?.username;
  const keyword = searchInput.trim();

  return (
    <>
      <PageHero size="tall" className="home-hero">
        <div className="home-hero-date on-photo">{dateLine}</div>
        <h1 className="home-greeting on-photo">
          {isAuthenticated ? `${greetingWord(now.getHours())}，${displayName}。` : '拾光博客。'}
        </h1>
        <p className="home-hero-sub on-photo">
          {isAuthenticated ? '从 React 路由写到粮道街的热干面，都记在这儿了。' : '写代码，也写武汉。'}
        </p>

        <div className="home-hero-stats on-photo">
          <Statistic title="篇文章" value={posts.length} />
          <Statistic title="个分类" value={Object.keys(categoryCountMap).length} />
          <Statistic title="次阅读" value={totalViews} />
        </div>

        <div className="home-hero-actions">
          <Button size="large" shape="round" className="hero-btn-solid" onClick={() => navigate('/write')}>
            写一篇
          </Button>
          <LiquidGlass as="button" type="button" className="hero-glass-btn" onClick={() => navigate('/archive')}>
            看归档和统计
          </LiquidGlass>
        </div>
      </PageHero>

      <div className="page-sheet home-sheet">
        <div className="page-container home-page">
          {/* 全文搜索与筛选 */}
          <Card className="search-filter-card" variant="borderless">
            <Row gutter={[10, 10]} align="middle">
              <Col xs={24} md={12}>
                <Input.Search
                  size="large"
                  allowClear
                  value={searchInput}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onSearch={handleSearchSubmit}
                  placeholder="搜标题、正文、作者或标签，空格分隔多个词"
                  enterButton={
                    <span>
                      <SearchOutlined /> 搜索
                    </span>
                  }
                />
              </Col>

              <Col xs={12} md={5}>
                <Select
                  size="large"
                  style={{ width: '100%' }}
                  value={selectedCategory}
                  onChange={handleCategoryChange}
                  aria-label="按分类筛选"
                  options={[
                    { value: 'ALL', label: '全部分类' },
                    ...allCategories.map((cat) => ({
                      value: cat,
                      label: `${cat} (${categoryCountMap[cat] || 0})`,
                    })),
                  ]}
                />
              </Col>

              <Col xs={12} md={4}>
                <Select
                  size="large"
                  style={{ width: '100%' }}
                  value={sortBy}
                  onChange={(v) => {
                    setSortBy(v);
                    setCurrentPage(1);
                  }}
                  aria-label="排序方式"
                  options={SORT_OPTIONS}
                />
              </Col>

              <Col xs={24} md={3}>
                <Button size="large" block disabled={!hasActiveFilters} onClick={handleResetFilters}>
                  重置
                </Button>
              </Col>
            </Row>
          </Card>

          <div className="search-aux-bar">
            <div className="search-aux-group">
              <span className="search-aux-label">最近搜过</span>
              {searchHistory.map((term) => (
                <Tag key={term} className="quick-term-tag" onClick={() => handleSearchSubmit(term)}>
                  {term}
                </Tag>
              ))}
            </div>

            {selectedTags.length > 0 && (
              <div className="search-aux-group">
                <span className="search-aux-label">已选标签</span>
                {selectedTags.map((tag) => (
                  <Tag key={tag} className="selected-filter-tag" closable onClose={() => handleToggleTag(tag)}>
                    #{tag}
                  </Tag>
                ))}
              </div>
            )}
          </div>

          <Row gutter={[{ xs: 0, lg: 48 }, 32]} className="home-main-row">
            <Col xs={24} lg={17}>
              <div className="list-status-bar">
                <h2 className="list-title">{keyword ? '搜索结果' : '全部文章'}</h2>
                <span className="list-count">
                  共找到 {filteredPosts.length} 篇{keyword ? `，关键词「${keyword}」` : ''}
                </span>
                {selectedCategory !== 'ALL' && (
                  <Tag className="selected-filter-tag" closable onClose={() => handleCategoryChange('ALL')}>
                    分类：{selectedCategory}
                  </Tag>
                )}
              </div>

              {paginatedPosts.length > 0 ? (
                <>
                  <div className="post-card-list">
                    {paginatedPosts.map((post, idx) => (
                      <PostCard
                        key={post.id}
                        post={post}
                        index={idx}
                        searchQuery={searchInput}
                        onTagClick={handleToggleTag}
                        onCategoryClick={handleCategoryChange}
                      />
                    ))}
                  </div>

                  <div className="home-pagination-wrap">
                    <Pagination
                      current={currentPage}
                      pageSize={PAGE_SIZE}
                      total={filteredPosts.length}
                      showTotal={(total) => `共 ${total} 篇`}
                      onChange={(page) => {
                        setCurrentPage(page);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    />
                  </div>
                </>
              ) : (
                <Card className="empty-result-card" variant="borderless">
                  <Empty description="没有找到符合条件的文章" image={Empty.PRESENTED_IMAGE_SIMPLE}>
                    <Button type="primary" onClick={handleResetFilters}>
                      清除筛选条件
                    </Button>
                  </Empty>
                </Card>
              )}
            </Col>

            <Col xs={24} lg={7}>
              <aside className="home-sidebar">
                <section className="sidebar-section">
                  <h3 className="sidebar-heading">读的人最多</h3>
                  <ol className="hot-post-list">
                    {hotPosts.map((item, idx) => (
                      <li key={item.id}>
                        <button type="button" className="hot-post-item" onClick={() => navigate(`/post/${item.id}`)}>
                          <span className="hot-rank">{idx + 1}</span>
                          <span className="hot-post-info">
                            <span className="hot-post-title">{item.title}</span>
                            <span className="hot-post-meta">{item.views || 0} 次阅读</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="sidebar-section">
                  <h3 className="sidebar-heading">
                    标签
                  </h3>
                  <div className="sidebar-tag-cloud">
                    {allTags.map(({ name, count }) => {
                      const active = selectedTags.includes(name);
                      return (
                        <Tag
                          key={name}
                          className={`cloud-tag ${active ? 'is-selected' : ''}`}
                          onClick={() => handleToggleTag(name)}
                        >
                          {name}
                          <span className="cloud-tag-count">{count}</span>
                        </Tag>
                      );
                    })}
                  </div>
                </section>

                <section className="sidebar-section">
                  <h3 className="sidebar-heading">分类</h3>
                  <div className="sidebar-category-list">
                    <button
                      type="button"
                      className={`sidebar-cat-item ${selectedCategory === 'ALL' ? 'is-active' : ''}`}
                      onClick={() => handleCategoryChange('ALL')}
                    >
                      <span>全部文章</span>
                      <span className="sidebar-cat-count">{posts.length}</span>
                    </button>
                    {allCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`sidebar-cat-item ${selectedCategory === cat ? 'is-active' : ''}`}
                        onClick={() => handleCategoryChange(cat)}
                      >
                        <span>{cat}</span>
                        <span className="sidebar-cat-count">{categoryCountMap[cat] || 0}</span>
                      </button>
                    ))}
                  </div>
                </section>
              </aside>
            </Col>
          </Row>
        </div>
      </div>
    </>
  );
}
