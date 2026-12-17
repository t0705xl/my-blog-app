import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Breadcrumb,
  Button,
  Card,
  Col,
  Divider,
  Popconfirm,
  Result,
  Row,
  Space,
  Tag,
  Typography,
  App as AntdApp,
} from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  FolderOutlined,
  HeartFilled,
  HeartOutlined,
  HomeOutlined,
  ShareAltOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from '@ant-design/icons';
import MarkdownRenderer from '../../components/MarkdownRenderer';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { estimateReadingTime, extractHeadings, parseDateTime } from '../../utils/highlight';
import './index.css';
import PageHero from '../../components/PageHero';

const { Title, Text } = Typography;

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

  // 每次进入新文章详情时记录一次阅读量（防 StrictMode 双触发）
  useEffect(() => {
    if (postId && viewedRef.current !== postId) {
      viewedRef.current = postId;
      incrementViews(postId);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [postId, incrementViews]);

  // 监听滚动更新顶部阅读进度条
  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.round((scrollTop / docHeight) * 100)));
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
      {/* 顶部细阅读进度条 */}
      <div className="reading-progress-track" aria-hidden="true">
        <div
          className="reading-progress-fill"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <PageHero size="short"></PageHero>
      <div className="page-sheet">
      <div className="page-container post-detail-page">
        <div className="detail-top-bar">
          <Breadcrumb
            items={[
              {
                title: (
                  <Link to="/">
                    <HomeOutlined /> 首页
                  </Link>
                ),
              },
              { title: post.category || '未分类' },
              { title: '文章详情' },
            ]}
          />

          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(-1)}
          >
            返回上一页
          </Button>
        </div>

        <Row gutter={[24, 24]}>
          <Col xs={24} lg={headings.length > 0 ? 18 : 24}>
            <Card className="detail-article-card" variant="borderless">
              {/* 文章头部元信息 */}
              <header className="detail-header">
                <Space size={8} wrap style={{ marginBottom: 12 }}>
                  <Tag color="cyan" icon={<FolderOutlined />} className="detail-cat-tag">
                    {post.category || '未分类'}
                  </Tag>
                  {(post.tags || []).map((tag) => (
                    <Tag key={tag} className="detail-sub-tag">
                      #{tag}
                    </Tag>
                  ))}
                </Space>

                <Title level={1} className="detail-title">
                  {post.title}
                </Title>

                <div className="detail-meta-row">
                  <Space size={16} wrap className="detail-meta-items">
                    <span>
                      <UserOutlined /> {post.author}
                    </span>
                    <span>
                      <CalendarOutlined /> 发布于 {post.date}
                    </span>
                    {post.updatedAt && (
                      <Text type="secondary" style={{ fontSize: 13 }}>
                        （更新于 {post.updatedAt}）
                      </Text>
                    )}
                    <span>
                      <ClockCircleOutlined /> 约 {readingMinutes} 分钟阅读
                    </span>
                    <span>
                      <EyeOutlined /> {post.views || 0} 次浏览
                    </span>
                  </Space>

                  {manageable && (
                    <Space size={8}>
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => navigate(`/edit/${post.id}`)}
                      >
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
                    </Space>
                  )}
                </div>
              </header>

              {post.summary && (
                <div className="detail-summary-box">
                  <span className="detail-summary-label">摘要</span>
                  <p>{post.summary}</p>
                </div>
              )}

              <Divider style={{ margin: '20px 0 28px' }} />

              {/* Markdown 富格式正文 */}
              <article className="detail-content-body">
                <MarkdownRenderer content={post.content} />
              </article>

              <Divider style={{ margin: '32px 0 20px' }} />

              {/* 文末点赞、分享与操作条 */}
              <div className="detail-actions-footer">
                <Space size={12} wrap>
                  <Button
                    type={isLiked ? 'primary' : 'default'}
                    icon={isLiked ? <HeartFilled /> : <HeartOutlined />}
                    onClick={handleLike}
                  >
                    {isLiked ? '已点赞' : '点赞支持'} ({post.likes || 0})
                  </Button>
                  <Button icon={<ShareAltOutlined />} onClick={handleShare}>
                    复制链接
                  </Button>
                </Space>

                <Text type="secondary" style={{ fontSize: 12.5 }}>
                  文章编号：{post.id}
                </Text>
              </div>
            </Card>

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

          {/* 右侧固定目录大纲 TOC */}
          {headings.length > 0 && (
            <Col xs={24} lg={6}>
              <aside className="detail-toc-sticky">
                <Card
                  size="small"
                  title={
                    <Space size={6}>
                      <UnorderedListOutlined />
                      <span>文章目录</span>
                    </Space>
                  }
                  className="detail-toc-card"
                  variant="borderless"
                >
                  <nav className="toc-list" aria-label="文章章节目录">
                    {headings.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className={`toc-link level-${h.level}`}
                        onClick={() => scrollToHeading(h.id)}
                      >
                        {h.text}
                      </button>
                    ))}
                  </nav>
                </Card>
              </aside>
            </Col>
          )}
        </Row>
      </div>
      </div>
    </>
  );
}
