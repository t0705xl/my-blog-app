import { useNavigate } from 'react-router-dom';
import { Card, Space, Tag, Typography } from 'antd';
import {
  ArrowRightOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  EyeOutlined,
  FolderOutlined,
  HeartOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  estimateReadingTime,
  extractContentSnippet,
  highlightText,
} from '../../utils/highlight';
import './index.css';

const { Paragraph } = Typography;

/**
 * 文章卡片组件（基于 Ant Design Card）
 * 支持搜索关键词高亮、正文命中上下文预览、分类与标签快速筛选及悬停微动效
 */
export default function PostCard({
  post,
  searchQuery = '',
  index = 0,
  onTagClick,
  onCategoryClick,
}) {
  const navigate = useNavigate();
  const readingMinutes = estimateReadingTime(post.content);

  // 如果存在搜索词且标题/摘要未命中但正文命中，展示正文命中片段
  const trimmedQuery = searchQuery.trim();
  const contentMatchSnippet = trimmedQuery
    ? extractContentSnippet(post.content, trimmedQuery, 125)
    : null;
  const summaryContainsQuery =
    trimmedQuery &&
    `${post.title} ${post.summary}`
      .toLowerCase()
      .includes(trimmedQuery.split(/\s+/)[0].toLowerCase());

  const handleOpenDetail = () => {
    navigate(`/post/${post.id}`);
  };

  return (
    <Card
      hoverable
      className="post-card stagger-item"
      style={{ '--stagger-index': index }}
      onClick={handleOpenDetail}
      variant="borderless"
    >
      <div className="post-card-top">
        <Tag
          color="cyan"
          icon={<FolderOutlined />}
          className="post-category-pill"
          onClick={(e) => {
            if (!onCategoryClick) return;
            e.stopPropagation();
            onCategoryClick(post.category);
          }}
        >
          {post.category || '未分类'}
        </Tag>

        <Space size={14} className="post-card-meta-top">
          <span>
            <CalendarOutlined /> {post.date?.slice(0, 10)}
          </span>
          <span>
            <ClockCircleOutlined /> 约 {readingMinutes} 分钟
          </span>
        </Space>
      </div>

      <h3 className="post-card-title">{highlightText(post.title, searchQuery)}</h3>

      <Paragraph ellipsis={{ rows: 2 }} className="post-card-summary">
        {highlightText(post.summary, searchQuery)}
      </Paragraph>

      {trimmedQuery && !summaryContainsQuery && contentMatchSnippet && (
        <div className="post-content-hit">
          <span className="post-content-hit-label">正文命中：</span>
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

        <div className="post-card-bottom-row">
          <Space size={14} className="post-card-stats">
            <span>
              <UserOutlined /> {highlightText(post.author, searchQuery)}
            </span>
            <span>
              <EyeOutlined /> {post.views || 0}
            </span>
            <span>
              <HeartOutlined /> {post.likes || 0}
            </span>
          </Space>

          <span className="post-read-more">
            阅读全文 <ArrowRightOutlined />
          </span>
        </div>
      </div>
    </Card>
  );
}
