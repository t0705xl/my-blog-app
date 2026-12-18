import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Button, Card, Col, Popconfirm, Result, Row, App as AntdApp } from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  DeleteOutlined,
  EditOutlined,
  HeartFilled,
  HeartOutlined,
  ShareAltOutlined,
} from '@ant-design/icons';
import MarkdownRenderer from '../../components/MarkdownRenderer';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { estimateReadingTime, extractHeadings, parseDateTime } from '../../utils/highlight';
import PageHero from '../../components/PageHero';
import './index.css';

// 标题滚到这条线以上即视为「正在读」
const TOC_ACTIVE_LINE = 120;

export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { posts, getPostById, deletePost, incrementViews, toggleLike, likedPostIds } =
    useBlog();
  const { canManagePost } = useAuth();

  const post = getPostById(id);
  const postId = post?.id;
  const viewedRef = useRef(null);
  const [readProgress, setReadProgress] = useState(0);
  const [activeHeadingId, setActiveHeadingId] = useState(null);

  // 每次进入新文章详情时记录一次阅读量（防 StrictMode 双触发；组件按 pathname 重新挂载时进度与目录状态自动归零）
  useEffect(() => {
    if (postId && viewedRef.current !== postId) {
      viewedRef.current = postId;
      incrementViews(postId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [postId, incrementViews]);

  // 根据当前文章动态同步浏览器标签页标题
  useEffect(() => {
    if (post?.title) {
      document.title = `${post.title} · 拾光博客`;
    } else {
      document.title = '文章不存在 · 拾光博客';
    }
  }, [post?.title]);

  // 监听滚动更新顶部阅读进度条
  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setReadProgress(docHeight <= 0 ? 0 : Math.min(100, Math.round((scrollTop / docHeight) * 100)));

      // 目录高亮：最后一个越过阅读线的小节标题
      let current = null;
      document.querySelectorAll('.markdown-body h2[id], .markdown-body h3[id]').forEach((el) => {
        if (el.getBoundingClientRect().top <= TOC_ACTIVE_LINE) current = el.id;
      });
      setActiveHeadingId(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const headings = useMemo(() => extractHeadings(post?.content || ''), [post?.content]);

  const { prevPost, nextPost } = useMemo(() => {
    if (!post) return { prevPost: null, nextPost: null };
    const sorted = [...posts].sort(
      (a, b) => parseDateTime(b.date) - parseDateTime(a.date)
    );
    const idx = sorted.findIndex((item) => String(item.id) === String(post.id));
    return {
      prevPost: idx > 0 ? sorted[idx - 1] : null,
      nextPost: idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null,
    };
  }, [posts, post]);

  if (!post) {
    return (
      <>
        <PageHero size="short">
          <div className="detail-hero-bar on-photo">
            <Breadcrumb
              items={[
                { title: <Link to="/">首页</Link> },
                { title: '文章不存在' },
              ]}
            />
            <Button type="text" icon={<ArrowLeftOutlined />} className="detail-back-btn" onClick={() => navigate(-1)}>
              返回上一页
            </Button>
          </div>
        </PageHero>
        <div className="page-sheet">
          <div className="page-container">
            <Result
              status="404"
              title="文章不存在或已被删除"
              subTitle="你访问的文章编号未找到，可以返回首页浏览其他精彩内容。"
              extra={
                <Button type="primary" onClick={() => navigate('/')}>
                  返回首页
                </Button>
              }
            />
          </div>
        </div>
      </>
    );
  }

  const isLiked = likedPostIds.includes(String(post.id));
  const manageable = canManagePost(post);
  const readingMinutes = estimateReadingTime(post.content);

  const handleLike = () => {
    const likedNow = toggleLike(post.id);
    message.success(likedNow ? '感谢点赞支持！' : '已取消点赞');
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      message.success('文章链接已复制到剪贴板');
    } catch {
      message.info('当前环境不支持自动复制，请直接复制浏览器地址栏链接');
    }
  };

  const handleDelete = () => {
    deletePost(post.id);
    message.success('文章已成功删除');
    navigate('/');
  };

  const scrollToHeading = (headingId) => {
    const el = document.getElementById(headingId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {/* 顶部 2px 阅读进度条 */}
      <div className="reading-progress-track" aria-hidden="true">
        <div className="reading-progress-fill" style={{ width: `${readProgress}%` }} />
      </div>

      <PageHero size="short">
        <div className="detail-hero-bar on-photo">
          <Breadcrumb
            items={[
              { title: <Link to="/">首页</Link> },
              {
                title: post.category ? (
                  <Link to={`/?category=${encodeURIComponent(post.category)}`}>{post.category}</Link>
                ) : (
                  '未分类'
                ),
              },
              { title: '正文' },
            ]}
          />
          <Button type="text" icon={<ArrowLeftOutlined />} className="detail-back-btn" onClick={() => navigate(-1)}>
            返回上一页
          </Button>
        </div>
      </PageHero>

      <div className="page-sheet">
        <div className="page-container post-detail-page">
          <Row gutter={[{ xs: 0, lg: 48 }, 32]}>
            <Col xs={24} lg={headings.length > 0 ? 18 : 24}>
              <header className="detail-header">
                <div className="detail-tag-row">
                  {post.category ? (
                    <Link
                      to={`/?category=${encodeURIComponent(post.category)}`}
                      className="detail-cat detail-filter-link"
                    >
                      {post.category}
                    </Link>
                  ) : (
                    <span className="detail-cat">未分类</span>
                  )}
                  {(post.tags || []).map((tag) => (
                    <Link
                      key={tag}
                      to={`/?tag=${encodeURIComponent(tag)}`}
                      className="detail-sub-tag detail-filter-link"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>

                <h1 className="detail-title">{post.title}</h1>

                <div className="detail-meta-row">
                  <div className="detail-meta-items">
                    <span className="detail-meta-author">{post.author}</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={post.date?.slice(0, 10)}>{post.date}</time>
                    {post.updatedAt && <span>（{post.updatedAt} 改过）</span>}
                    <span aria-hidden="true">·</span>
                    <span>约 {readingMinutes} 分钟</span>
                    <span aria-hidden="true">·</span>
                    <span>{post.views || 0} 次阅读</span>
                  </div>

                  {manageable && (
                    <div className="detail-manage">
                      <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/edit/${post.id}`)}>
                        编辑
                      </Button>
                      <Popconfirm
                        title="确认删除这篇文章？"
                        description="删除后不可恢复，确定继续吗？"
                        okText="确认删除"
                        cancelText="取消"
                        okButtonProps={{ danger: true }}
                        onConfirm={handleDelete}
                      >
                        <Button size="small" danger icon={<DeleteOutlined />}>
                          删除
                        </Button>
                      </Popconfirm>
                    </div>
                  )}
                </div>
              </header>

              {post.summary && <p className="detail-summary">{post.summary}</p>}

              {/* Markdown 富格式正文 */}
              <article className="detail-content-body">
                <MarkdownRenderer content={post.content} />
              </article>

              {/* 文末点赞与分享 */}
              <div className="detail-actions-footer">
                <div className="detail-manage">
                  <Button
                    type={isLiked ? 'primary' : 'default'}
                    shape="round"
                    icon={isLiked ? <HeartFilled /> : <HeartOutlined />}
                    onClick={handleLike}
                  >
                    {isLiked ? '已点赞' : '点赞'} · {post.likes || 0}
                  </Button>
                  <Button shape="round" icon={<ShareAltOutlined />} onClick={handleShare}>
                    复制链接
                  </Button>
                </div>
                <span className="detail-post-id">编号 {post.id}</span>
              </div>

              {/* 上一篇 / 下一篇导航 */}
              <div className="detail-prev-next">
                {prevPost ? (
                  <Card
                    hoverable
                    size="small"
                    className="nav-post-card"
                    variant="borderless"
                    onClick={() => navigate(`/post/${prevPost.id}`)}
                  >
                    <div className="nav-post-dir">
                      <ArrowLeftOutlined /> 上一篇
                    </div>
                    <div className="nav-post-title">{prevPost.title}</div>
                  </Card>
                ) : (
                  <div />
                )}

                {nextPost ? (
                  <Card
                    hoverable
                    size="small"
                    className="nav-post-card align-right"
                    variant="borderless"
                    onClick={() => navigate(`/post/${nextPost.id}`)}
                  >
                    <div className="nav-post-dir">
                      下一篇 <ArrowRightOutlined />
                    </div>
                    <div className="nav-post-title">{nextPost.title}</div>
                  </Card>
                ) : (
                  <div />
                )}
              </div>
            </Col>

            {/* 右侧固定目录 */}
            {headings.length > 0 && (
              <Col xs={24} lg={6}>
                <aside className="detail-toc-sticky">
                  <h2 className="toc-heading">本文目录</h2>
                  <nav className="toc-list" aria-label="文章章节目录">
                    {headings.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className={`toc-link level-${h.level} ${activeHeadingId === h.id ? 'is-active' : ''}`}
                        aria-current={activeHeadingId === h.id ? 'location' : undefined}
                        onClick={() => scrollToHeading(h.id)}
                      >
                        {h.text}
                      </button>
                    ))}
                  </nav>
                </aside>
              </Col>
            )}
          </Row>
        </div>
      </div>
    </>
  );
}
