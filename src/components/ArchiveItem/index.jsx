import { Link, useNavigate } from 'react-router-dom';
import { Button, Popconfirm, Space, Tag, Tooltip, App as AntdApp } from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  HeartOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import './index.css';

/**
 * 归档项组件（对应项目结构 src/components/ArchiveItem）
 * 展示单篇归档文章的日期、标题、分类、标签、数据统计与权限受控操作
 */
export default function ArchiveItem({ post }) {
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { canManagePost } = useAuth();
  const { deletePost } = useBlog();

  const manageable = canManagePost(post);
  const dayLabel = post.date ? post.date.slice(5, 10) : '--';

  const handleDelete = () => {
    deletePost(post.id);
    message.success(`已删除文章「${post.title}」`);
  };

  return (
    <div className="archive-item-card">
      <div className="archive-item-main">
        <span className="archive-date-badge">{dayLabel}</span>

        <div className="archive-item-body">
          <div className="archive-item-title-row">
            <Link to={`/post/${post.id}`} className="archive-item-title">
              {post.title}
            </Link>
            <Tag color="cyan" className="archive-cat-tag">
              {post.category || '未分类'}
            </Tag>
          </div>

          <div className="archive-item-meta">
            <Space size={12} wrap>
              <span>
                <UserOutlined /> {post.author}
              </span>
              <span>
                <EyeOutlined /> {post.views || 0}
              </span>
              <span>
                <HeartOutlined /> {post.likes || 0}
              </span>
            </Space>

            <div className="archive-item-tags">
              {(post.tags || []).slice(0, 3).map((tag) => (
                <Tag key={tag} className="archive-mini-tag">
                  #{tag}
                </Tag>
              ))}
            </div>
          </div>
        </div>
      </div>

      {manageable && (
        <div className="archive-item-actions">
          <Tooltip title="编辑文章">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => navigate(`/edit/${post.id}`)}
            />
          </Tooltip>
          <Popconfirm
            title="确认删除这篇文章？"
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={handleDelete}
          >
            <Tooltip title="删除文章">
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </div>
      )}
    </div>
  );
}
