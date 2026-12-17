import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Col,
  Empty,
  Input,
  Pagination,
  Row,
  Select,
  Space,
  Statistic,
  Tag,
  Typography,
} from 'antd';
import {
  BarChartOutlined,
  ClearOutlined,
  EditOutlined,
  FireOutlined,
  HistoryOutlined,
  SearchOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import PostCard from '../../components/PostCard';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { parseDateTime, stripMarkdown } from '../../utils/highlight';
import { readStorage, STORAGE_KEYS, writeStorage } from '../../utils/storage';
import './index.css';
import PageHero from '../../components/PageHero';

const { Title, Paragraph, Text } = Typography;
const PAGE_SIZE = 5;

const SORT_OPTIONS = [
  { value: 'newest', label: '最新发布' },
  { value: 'oldest', label: '最早发布' },
  { value: 'views', label: '最多阅读' },
  { value: 'likes', label: '最多点赞' },
];

export default function Home() {
  const navigate = useNavigate();
  const { posts, allCategories, allTags } = useBlog();
  const { isAuthenticated, currentUser } = useAuth();

  const [searchInput, setSearchInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedTags, setSelectedTags] = useState([]);
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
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
  };

  const handleToggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setSelectedCategory('ALL');
    setSelectedTags([]);
    setSortBy('newest');
    setCurrentPage(1);
  };

  // 全文检索（标题、摘要、Markdown 清洗后的正文、作者、分类、标签）+ 多维筛选 + 排序
  const filteredPosts = useMemo(() => {
    const keywords = searchInput
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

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

  const totalViews = useMemo(
    () => posts.reduce((sum, p) => sum + (p.views || 0), 0),
    [posts]
  );

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    selectedCategory !== 'ALL' ||
    selectedTags.length > 0 ||
    sortBy !== 'newest';

  const paginatedPosts = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredPosts.slice(start, start + PAGE_SIZE);
  }, [filteredPosts, currentPage]);

  // 分类数量映射
  const categoryCountMap = useMemo(() => {
    const map = {};
    posts.forEach((p) => {
      const cat = p.category || '未分类';
      map[cat] = (map[cat] || 0) + 1;
    });
    return map;
  }, [posts]);

  return (
    <>
      <PageHero size="tall"><h1 className="page-hero-title on-photo">拾光博客</h1></PageHero>
      <div className="page-sheet">
    <div className="page-container home-page">
      {/* 顶部视觉介绍横幅 */}
      <section className="home-hero">
        <div className="home-hero-content">
          <div className="home-hero-eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            <span>拾光卷首 · ISSUE 2026 · REACT 19 × MARKDOWN</span>
          </div>
          <Title level={1} className="home-hero-title">
            {isAuthenticated
              ? `你好，${currentUser?.profile?.name || currentUser?.username}，今天想写点什么？`
              : '拾光博客 · 记录代码实践与生活灵感'}
          </Title>
          <Paragraph className="home-hero-desc">
            支持全文关键词检索与高亮、多标签交叉筛选、Markdown 分栏实时预览、时间线归档图表统计及暗色阅读模式。
          </Paragraph>

          <Space size={12} wrap>
            <Button
              type="primary"
              size="large"
              icon={<EditOutlined />}
              onClick={() => navigate('/write')}
            >
              开始写文章
            </Button>
            <Button
              size="large"
              icon={<BarChartOutlined />}
              onClick={() => navigate('/archive')}
            >
              查看归档与统计
            </Button>
          </Space>
        </div>

        <div className="home-hero-stats">
          <div className="hero-stat-card">
            <Statistic title="全站文章" value={posts.length} suffix="篇" />
          </div>
          <div className="hero-stat-card">
            <Statistic title="分类栏目" value={Object.keys(categoryCountMap).length} suffix="类" />
          </div>
          <div className="hero-stat-card">
            <Statistic title="累计阅读" value={totalViews} />
          </div>
        </div>
      </section>

      {/* 全文搜索与高级筛选面板 */}
      <Card className="search-filter-card" variant="borderless">
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} md={11}>
            <Input.Search
              size="large"
              allowClear
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              onSearch={handleSearchSubmit}
              placeholder="全文检索：输入标题、正文关键词、作者或标签（支持空格多词）"
              enterButton={
                <span>
                  <SearchOutlined /> 搜索
                </span>
              }
            />
          </Col>

          <Col xs={12} sm={12} md={6}>
            <Select
              size="large"
              style={{ width: '100%' }}
              value={selectedCategory}
              onChange={handleCategoryChange}
              options={[
                { value: 'ALL', label: '全部分类' },
                ...allCategories.map((cat) => ({
                  value: cat,
                  label: `${cat} (${categoryCountMap[cat] || 0})`,
                })),
              ]}
            />
          </Col>

          <Col xs={12} sm={12} md={4}>
            <Select
              size="large"
              style={{ width: '100%' }}
              value={sortBy}
              onChange={(v) => {
                setSortBy(v);
                setCurrentPage(1);
              }}
              options={SORT_OPTIONS}
            />
          </Col>

          <Col xs={24} md={3}>
            <Button
              size="large"
              block
              icon={<ClearOutlined />}
              disabled={!hasActiveFilters}
              onClick={handleResetFilters}
            >
              重置
            </Button>
          </Col>
        </Row>

        {/* 标签多选 + 搜索历史快捷条 */}
        <div className="search-aux-bar">
          <div className="search-aux-group">
            <span className="search-aux-label">
              <HistoryOutlined /> 快捷搜索：
            </span>
            {searchHistory.map((term) => (
              <Tag
                key={term}
                className="quick-term-tag"
                onClick={() => handleSearchSubmit(term)}
              >
                {term}
              </Tag>
            ))}
          </div>

          {selectedTags.length > 0 && (
            <div className="search-aux-group">
              <span className="search-aux-label">已选标签：</span>
              {selectedTags.map((tag) => (
                <Tag
                  key={tag}
                  color="cyan"
                  closable
                  onClose={() => handleToggleTag(tag)}
                >
                  #{tag}
                </Tag>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* 主体两栏布局：左侧文章流 + 右侧发现栏 */}
      <Row gutter={[24, 24]} className="home-main-row">
        <Col xs={24} lg={17}>
          <div className="list-status-bar">
            <Text type="secondary">
              共找到 <Text strong>{filteredPosts.length}</Text> 篇文章
              {searchInput.trim() ? `（关键词：“${searchInput.trim()}”）` : ''}
            </Text>
            {selectedCategory !== 'ALL' && (
              <Tag
                color="cyan"
                closable
                onClose={() => handleCategoryChange('ALL')}
              >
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
              <Empty
                description="没有找到符合筛选条件的文章"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              >
                <Button type="primary" onClick={handleResetFilters}>
                  清除筛选条件
                </Button>
              </Empty>
            </Card>
          )}
        </Col>

        {/* 右侧边栏：热门文章、分类导航、标签云 */}
        <Col xs={24} lg={7}>
          <div className="home-sidebar">
            <Card
              title={
                <Space size={6}>
                  <FireOutlined style={{ color: '#f59e0b' }} />
                  <span>热门阅读</span>
                </Space>
              }
              className="sidebar-card"
              variant="borderless"
            >
              <div className="hot-post-list">
                {[...posts]
                  .sort((a, b) => (b.views || 0) - (a.views || 0))
                  .slice(0, 4)
                  .map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      className="hot-post-item"
                      onClick={() => navigate(`/post/${item.id}`)}
                    >
                      <span className={`hot-rank rank-${idx + 1}`}>{idx + 1}</span>
                      <span className="hot-post-info">
                        <span className="hot-post-title">{item.title}</span>
                        <span className="hot-post-meta">
                          {item.views || 0} 阅读 · {item.date?.slice(0, 10)}
                        </span>
                      </span>
                    </button>
                  ))}
              </div>
            </Card>

            <Card
              title={
                <Space size={6}>
                  <TagsOutlined style={{ color: 'var(--accent-primary)' }} />
                  <span>标签筛选（可多选）</span>
                </Space>
              }
              className="sidebar-card"
              variant="borderless"
            >
              <div className="sidebar-tag-cloud">
                {allTags.map(({ name, count }) => {
                  const active = selectedTags.includes(name);
                  return (
                    <Tag
                      key={name}
                      color={active ? 'cyan' : undefined}
                      className={`cloud-tag ${active ? 'is-selected' : ''}`}
                      onClick={() => handleToggleTag(name)}
                    >
                      #{name} ({count})
                    </Tag>
                  );
                })}
              </div>
            </Card>

            <Card title="分类专栏" className="sidebar-card" variant="borderless">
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
            </Card>
          </div>
        </Col>
      </Row>
    </div>
      </div>
    </>
  );
}
