import { useNavigate } from 'react-router-dom';
import { Card, Tag, Typography } from 'antd';
import { estimateReadingTime, extractContentSnippet, highlightText } from '../../utils/highlight';
import './index.css';

const { Paragraph } = Typography;

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateStr.slice(0, 10);
  return y === new Date().getFullYear() ? `${m} 月 ${d} 日` : `${y} 年 ${m} 月 ${d} 日`;
}

/**
 * 文章卡片（Ant Design Card）：细线分隔的列表行
 * 支持搜索关键词高亮、正文命中上下文、分类与标签快速筛选
 */
export default function PostCard({ post, searchQuery = '', index = 0, onTagClick, onCategoryClick }) {
  const navigate = useNavigate();
  const readingMinutes = estimateReadingTime(post.content);

  // 标题、摘要没命中但正文命中时，展示正文命中片段
  const trimmedQuery = searchQuery.trim();
  const contentMatchSnippet = trimmedQuery ? extractContentSnippet(post.content, trimmedQuery, 125) : null;
  const summaryContainsQuery =
    trimmedQuery &&
    `${post.title} ${post.summary}`.toLowerCase().includes(trimmedQuery.split(/\s+/)[0].toLowerCase());

  return (
    <Card
      hoverable
      className="post-card stagger-item"
      style={{ '--stagger-index': index }}
      onClick={() => navigate(`/post/${post.id}`)}
      variant="borderless"
    >
      <div className="post-card-meta">
        <button
          type="button"
          className="post-card-cat"
          onClick={(e) => {
            if (!onCategoryClick) return;
            e.stopPropagation();
            onCategoryClick(post.category);
          }}
        >
          {post.category || '未分类'}
        </button>
        <span aria-hidden="true">·</span>
        <time dateTime={post.date?.slice(0, 10)}>{formatDate(post.date)}</time>
        <span aria-hidden="true">·</span>
        <span>约 {readingMinutes} 分钟</span>
      </div>

      <h3 className="post-card-title">{highlightText(post.title, searchQuery)}</h3>

      <Paragraph ellipsis={{ rows: 2 }} className="post-card-summary">
        {highlightText(post.summary, searchQuery)}
      </Paragraph>

      {trimmedQuery && !summaryContainsQuery && contentMatchSnippet && (
        <div className="post-content-hit">
          <span className="post-content-hit-label">正文命中</span>
          <span>{highlightText(contentMatchSnippet, searchQuery)}</span>
        </div>
      )}

      <div className="post-card-footer">
        <div className="post-card-tags">
          {(post.tags || []).map((tag) => (
            <Tag
              key={tag}
              className="post-tag-chip"
              onClick={(e) => {
                if (!onTagClick) return;
                e.stopPropagation();
                onTagClick(tag);
              }}
            >
              #{highlightText(tag, searchQuery)}
            </Tag>
          ))}
        </div>

        <div className="post-card-stats">
          <span>{highlightText(post.author, searchQuery)}</span>
          <span aria-hidden="true">·</span>
          <span>{post.views || 0} 阅读</span>
          <span aria-hidden="true">·</span>
          <span>{post.likes || 0} 赞</span>
        </div>
      </div>
    </Card>
  );
}
