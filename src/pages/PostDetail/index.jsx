import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Button, Popconfirm, Result, App as AntdApp } from 'antd';
import BreakText from '../../components/BreakText';
import { Slide } from '../../components/Cover';
import { PHOTOS } from '../../components/Cover/fields';
import { HeartIcon, ShareIcon } from '../../components/Header/icons';
import LiquidGlass from '../../components/LiquidGlass';
import { refreshGlass } from '../../components/LiquidGlass/glassTone';
import MarkdownRenderer from '../../components/MarkdownRenderer';
import SelectionPopover from '../../components/SelectionPopover';
import SkyBand from '../../components/SkyBand';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { estimateReadingTime, extractHeadings, parseDateTime } from '../../utils/highlight';
import { dropLight } from '../../utils/lampSource';
import { useGoBack } from '../../utils/navigation';
import { playLike } from '../../utils/sound';
import { clock, dateParts, dayLabel, shortName, sunPhrase } from '../../utils/time';
import { useReading } from './useReading';
import './index.css';

/**
 * 文章详情页（/post/:id）
 * - 封面铺满页头，下沿是写完那天的天光带，灯停在写完的时刻
 * - 顶部细线和底部阅读条同步显示进度；读到文末点亮一盏灯，归档图上能看到
 * - 目录、点赞、复制链接、相邻文章；有权限时可编辑、删除
 */
export default function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { message } = AntdApp.useApp();
  const { posts, getPostById, deletePost, incrementViews, toggleLike, likedPostIds, readPostIds, markRead, highlights } = useBlog();
  const { canManagePost } = useAuth();

  const post = getPostById(id);
  const postId = post ? String(post.id) : null;
  const postHighlights = useMemo(
    () => (postId ? highlights.filter((h) => h.postId === postId) : []),
    [highlights, postId]
  );
  const viewedRef = useRef(null);
  const contentRef = useRef(null);
  const endRef = useRef(null);
  const [tocOpen, setTocOpen] = useState(false);

  const headings = useMemo(() => extractHeadings(post?.content || ''), [post?.content]);
  const wasRead = readPostIds.includes(postId);
  // 这次打开时刚点亮的，文案和下次再来不同
  const [justLit, setJustLit] = useState(0);
  // 光正从吊灯往下落，落到了文末的灯才亮
  const [falling, setFalling] = useState(false);
  const { barRef, lineRef, activeId } = useReading({
    contentRef,
    endRef,
    enabled: Boolean(postId),
    onFinish: () => {
      if (wasRead) return;
      setJustLit(readPostIds.length + 1);
      setFalling(true);
      markRead(postId);
      dropLight(endRef.current?.querySelector('i')).then(() => setFalling(false));
    },
  });

  // 每次进入新文章详情时记录一次阅读量（防 StrictMode 双触发）
  useEffect(() => {
    if (postId && viewedRef.current !== postId) {
      viewedRef.current = postId;
      incrementViews(postId);
    }
    refreshGlass();
  }, [postId, incrementViews]);

  // 根据当前文章动态同步浏览器标签页标题
  useEffect(() => {
    document.title = `${post?.title || '文章不存在'} · 拾光博客`;
  }, [post?.title]);

  // 目录弹层：点别处、按 Esc 关闭
  useEffect(() => {
    if (!tocOpen) return undefined;
    const close = (e) => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !e.target.closest('.reading-bar')) setTocOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [tocOpen]);

  const { newer, older } = useMemo(() => {
    const sorted = [...posts].sort((a, b) => parseDateTime(b.date) - parseDateTime(a.date));
    const at = sorted.findIndex((item) => String(item.id) === postId);
    return { newer: at > 0 ? sorted[at - 1] : null, older: at >= 0 ? sorted[at + 1] || null : null };
  }, [posts, postId]);

  if (!post) {
    return (
      <div className="wrap page-top">
        <Result
          status="404"
          title="文章不存在或已被删除"
          subTitle="这个链接里的文章找不到了，可以回首页看看别的。"
          extra={
            <Button type="primary" shape="round" onClick={() => navigate('/')}>
              返回首页
            </Button>
          }
        />
      </div>
    );
  }

  const isLiked = likedPostIds.includes(postId);
  const manageable = canManagePost(post);
  const written = dateParts(post.date);
  const activeHeading = headings.find((h) => h.id === activeId);

  const handleLike = () => {
    const liked = toggleLike(post.id);
    if (liked) playLike();
    message.success(liked ? '谢谢你的赞' : '已取消点赞');
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      message.success('链接已复制');
    } catch {
      message.info('没能自动复制，请从地址栏复制');
    }
  };

  const handleDelete = () => {
    deletePost(post.id);
    message.success('文章已删除');
    navigate('/');
  };

  const scrollToHeading = (headingId) => {
    setTocOpen(false);
    document.getElementById(headingId)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const tocItems = headings.map((h) => (
    <button
      key={h.id}
      type="button"
      className={`toc-link level-${h.level}`}
      aria-current={activeId === h.id ? 'location' : undefined}
      onClick={() => scrollToHeading(h.id)}
    >
      {h.text}
    </button>
  ));

  let endNote = '';
  if (justLit) endNote = `读完了，亮起第 ${justLit} 盏灯。`;
  else if (wasRead) endNote = '这篇读过了。';

  return (
    <>
      {/* 顶部阅读进度细线 */}
      <div className="reading-line" ref={lineRef} aria-hidden="true" />

      <Slide post={post} solo>
        <Breadcrumb
          className="detail-crumb"
          items={[
            { title: <Link to="/">首页</Link> },
            {
              title: post.category ? (
                <Link to={`/?category=${encodeURIComponent(post.category)}`}>{post.category}</Link>
              ) : (
                '未分类'
              ),
            },
          ]}
        />
        <h1>
          <BreakText text={post.title} balance />
        </h1>
        <span className="slide-meta num">
          <b>{shortName(post.author)}</b>
          <time dateTime={post.date?.slice(0, 10)}>{dayLabel(post.date)}</time>
          <span>约 {estimateReadingTime(post.content)} 分钟</span>
          <span>{(post.views || 0).toLocaleString('en-US')} 次阅读</span>
        </span>
      </Slide>
      <SkyBand date={post.date} />

      <article className="wrap detail">
        <div className="detail-body">
          <div className="detail-actions">
            <button type="button" className="text-link" onClick={goBack}>
              返回上一页
            </button>
            {manageable && (
              <>
                <button type="button" className="text-link" onClick={() => navigate(`/edit/${post.id}`)}>
                  编辑
                </button>
                <Popconfirm
                  title="确认删除这篇文章？"
                  description="删除后不可恢复，确定继续吗？"
                  okText="确认删除"
                  cancelText="取消"
                  okButtonProps={{ danger: true }}
                  onConfirm={handleDelete}
                >
                  <button type="button" className="text-link is-danger">
                    删除
                  </button>
                </Popconfirm>
              </>
            )}
            {post.updatedAt && <span className="detail-updated">{dayLabel(post.updatedAt)}改过</span>}
          </div>

          {post.summary && <p className="detail-summary">{post.summary}</p>}
          {PHOTOS[postId] && <p className="md-caption">{PHOTOS[postId].credit}</p>}

          <div className="detail-content" ref={contentRef}>
            <MarkdownRenderer content={post.content} />
          </div>
          <SelectionPopover containerRef={contentRef} post={post} />

          {postHighlights.length > 0 && (
            <section className="detail-highlights" aria-label="本文摘录">
              <div className="detail-highlights-head">
                <span>本文已收藏 {postHighlights.length} 条书摘</span>
                <Link to="/about" className="text-link">
                  在个人中心管理
                </Link>
              </div>
              {postHighlights.map((hl) => (
                <blockquote key={hl.id}>“{hl.text}”</blockquote>
              ))}
            </section>
          )}

          {(post.tags || []).length > 0 && (
            <p className="detail-tags">
              {post.tags.map((tag) => (
                <Link key={tag} to={`/?tag=${encodeURIComponent(tag)}`}>
                  {tag}
                </Link>
              ))}
            </p>
          )}

          {/* 杂志用一个小记号收尾，这里是一盏灯，读到这里，吊灯落下一滴光把它点亮 */}
          <div className={`detail-end ${wasRead && !falling ? 'is-on' : ''}`} ref={endRef}>
            <i aria-hidden="true" />
            <p>
              {written && `${dayLabel(post.date)} ${clock(written.t)} 写完，${sunPhrase(post.date)}。`}
              <span className="detail-end-note">
                <b role="status">{endNote}</b>
                <Link to="/archive" state={{ lit: postId }} className="text-link">
                  在归档里找这盏灯
                </Link>
              </span>
            </p>
          </div>

          {(newer || older) && (
            <nav className="detail-neighbours" aria-label="相邻文章">
              {[
                ['后一篇', newer],
                ['前一篇', older],
              ].map(([label, item]) =>
                item ? (
                  <Link key={label} to={`/post/${item.id}`}>
                    <small>{label}</small>
                    <BreakText text={item.title} />
                  </Link>
                ) : (
                  <span key={label} />
                )
              )}
            </nav>
          )}
        </div>

        {/* 右侧吸顶目录 */}
        {headings.length > 0 && (
          <nav className="detail-toc" aria-label="目录">
            {tocItems}
          </nav>
        )}
      </article>

      {/* 底部阅读条：点赞、当前小节与进度、复制链接。放到 body 下，固定定位不受页面动画影响 */}
      {createPortal(
        <div className="reading-bar">
          <LiquidGlass adaptive className="reading-bar-main">
            <button
              type="button"
              className={`reading-like ${isLiked ? 'is-on' : ''}`}
              onClick={handleLike}
              aria-label={isLiked ? '取消点赞' : '点赞'}
              aria-pressed={isLiked}
            >
              <HeartIcon />
              <span className="num">{post.likes || 0}</span>
            </button>
            <button
              type="button"
              className={`reading-now ${wasRead ? 'is-done' : ''}`}
              ref={barRef}
              aria-expanded={tocOpen}
              disabled={headings.length === 0}
              onClick={() => setTocOpen((v) => !v)}
            >
              <span>{activeHeading?.text || (headings.length ? '目录' : post.title)}</span>
              <i aria-hidden="true" />
            </button>
            <button type="button" className="reading-share" onClick={handleShare} aria-label="复制链接" title="复制链接">
              <ShareIcon />
            </button>
          </LiquidGlass>
          <div className={`reading-sheet frost ${tocOpen ? 'is-open' : ''}`} inert={!tocOpen}>
            {tocItems}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
