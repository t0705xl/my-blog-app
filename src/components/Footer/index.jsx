import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './index.css';

/**
 * 全站页脚组件
 * 展示技术栈、快捷导航、GitHub 仓库链接，以及基于 navigator.onLine 的实时在线/离线状态。
 */
export default function Footer() {
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

  // 订阅浏览器网络连通事件，实时更新在线/离线缓存状态提示
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return (
    <footer className="site-footer">
      <div className="wrap site-footer-inner">
        <p>
          拾光博客，用 React 19、Ant Design 6、React Router 7 和 Vite 写成，数据只存在你的浏览器里。
          <span className="footer-photo-credit">照片：ZhengZhou（CC BY-SA 4.0）、fllee（CC BY-SA 3.0）</span>
        </p>
        <nav className="footer-links" aria-label="页脚链接">
          <Link to="/">首页</Link>
          <Link to="/archive">归档</Link>
          <Link to="/write">写文章</Link>
          <Link to="/about">我的</Link>
          <a href="https://github.com/t0705xl/my-blog-app" target="_blank" rel="noreferrer">
            GitHub
          </a>
          <span className="network-status" role="status">
            {online ? '在线，PWA 已就绪，断网也能看' : '离线中，正在看缓存'}
          </span>
        </nav>
      </div>
    </footer>
  );
}
