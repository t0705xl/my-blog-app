import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Card } from 'antd';
import BreakText from '../BreakText';
import { Lamp, Numerals } from '../Brand';
import Cover from '../Cover';
import { estimateReadingTime, extractContentSnippet, highlightText } from '../../utils/highlight';
import { useOpenPost } from '../../utils/navigation';
import { beijingNow, dateParts, dayLabel, shortName } from '../../utils/time';
import './index.css';

/**
 * 文章卡片（Ant Design Card）：左边日期，中间文字，右边封面，细线分隔
 * 支持搜索关键词高亮、正文命中上下文、分类与标签快速筛选；点开时封面会移动到文章页头
 */
export default function PostCard({
  post,
  searchQuery = '',
  highlight = searchQuery,
  index = 0,
  read = false,
  featured = false,
  onTagClick,
  onCategoryClick,
}) {
  const coverRef = useRef(null);
  const openPost = useOpenPost();
  const date = dateParts(post.date);
  const snippet = searchQuery.trim() ? extractContentSnippet(post, searchQuery) : null;

  const open = () => openPost(post.id, coverRef.current);

  const handleTitleClick = (e) => {
    // 按住 Ctrl 等组合键时交给浏览器开新标签页
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      e.stopPropagation();
      return;
    }
    e.preventDefault();
  };

  const filterBy = (handler, value) => (e) => {
    e.stopPropagation();
    handler?.(value);
  };

  return (
    <Card
      className={`post-card stagger-item ${featured ? 'is-featured' : ''}`}
      data-post-id={post.id}
      style={{ '--stagger-index': index }}
      variant="borderless"
      onClick={open}
    >
      <div className="post-card-date" aria-hidden="true">
        {date && (
          <>
            <Numerals value={date.d} height={29} />
            <small>
              {date.y !== beijingNow().y && (
                <>
                  {date.y} 年<br />
                </>
              )}
              <span>
                {date.m} 月{read && <Lamp on />}
              </span>
            </small>
          </>
        )}
      </div>

      <div className="post-card-main">
        <div className="post-card-meta">
          <button type="button" className="post-card-cat" onClick={filterBy(onCategoryClick, post.category)}>
            {post.category || '未分类'}
          </button>
          <time dateTime={post.date?.slice(0, 10)} className="post-card-day">
            {dayLabel(post.date)}
            {read && <Lamp on label="读过" />}
          </time>
          <span>约 {estimateReadingTime(post.content)} 分钟</span>
        </div>

        <h3 className="post-card-title">
          <Link to={`/post/${post.id}`} onClick={handleTitleClick}>
            <BreakText text={post.title} query={highlight} />
          </Link>
        </h3>

        <p className="post-card-summary">{highlightText(post.summary, highlight)}</p>

        {snippet && (
          <p className="post-content-hit">正文里提到：{highlightText(snippet, highlight)}</p>
        )}

        <div className="post-card-foot num">
          <span>{highlightText(shortName(post.author), highlight)}</span>
          <span>{(post.views || 0).toLocaleString('en-US')} 次阅读</span>
          <span>{post.likes || 0} 个赞</span>
          <span className="post-card-tags">
            {(post.tags || []).map((tag) => (
              <button key={tag} type="button" className="post-card-tag" onClick={filterBy(onTagClick, tag)}>
                {highlightText(tag, highlight)}
              </button>
            ))}
          </span>
        </div>
      </div>

      <Cover post={post} ref={coverRef} />
    </Card>
  );
}
