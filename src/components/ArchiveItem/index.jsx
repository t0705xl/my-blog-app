import { Link, useNavigate } from 'react-router-dom';
import { Popconfirm, App as AntdApp } from 'antd';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { shortName } from '../../utils/time';
import './index.css';

/**
 * 归档项组件（对应项目结构 src/components/ArchiveItem）
 * 展示单篇归档文章的标题、日期、分类、作者、阅读与点赞，以及权限受控的编辑、删除
 */
export default function ArchiveItem({ post }) {
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { canManagePost } = useAuth();
  const { deletePost } = useBlog();

  const handleDelete = () => {
    deletePost(post.id);
    message.success(`已删除文章「${post.title}」`);
  };

  return (
    <div className="archive-item">
      <div className="archive-item-main">
        <Link to={`/post/${post.id}`} className="archive-item-title">
          {post.title}
        </Link>
        <p className="archive-item-meta num">
          <span>{Number(post.date?.slice(8, 10)) || '--'} 日</span>
          <span>{post.category || '未分类'}</span>
          <span>{shortName(post.author)}</span>
          <span>{post.views || 0} 次阅读</span>
          <span>{post.likes || 0} 个赞</span>
        </p>
      </div>

      {canManagePost(post) && (
        <div className="archive-item-actions">
          <button type="button" onClick={() => navigate(`/edit/${post.id}`)} aria-label={`编辑《${post.title}》`}>
            编辑
          </button>
          <Popconfirm
            title="确认删除这篇文章？"
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={handleDelete}
          >
            <button type="button" aria-label={`删除《${post.title}》`}>
              删除
            </button>
          </Popconfirm>
        </div>
      )}
    </div>
  );
}
