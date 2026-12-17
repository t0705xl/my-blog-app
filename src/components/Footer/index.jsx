import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SealMark } from '../Header';
import './index.css';

export default function Footer() {
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));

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
      <div className="site-footer-inner">
        <div className="footer-row">
          <span className="footer-brand">
            <SealMark className="small" />
            拾光博客
          </span>
          <span className="footer-desc">
            React 19 · Ant Design 6 · React Router 7 · Vite 写成，数据只存在你的浏览器里。
          </span>
        </div>

        <div className="footer-row footer-row--meta">
          <nav className="footer-links" aria-label="页脚链接">
            <Link to="/">首页</Link>
            <Link to="/archive">归档统计</Link>
            <Link to="/write">写文章</Link>
            <Link to="/about">个人中心</Link>
            <a href="https://github.com/t0705xl" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </nav>
          <span className="footer-meta">
            <span className="network-status" role="status">
              <span className={`footer-status-dot ${online ? 'is-online' : 'is-offline'}`} aria-hidden="true" />
              {online ? '在线' : '离线中，正在使用缓存'}
            </span>
            <span>PWA 已就绪</span>
            <span>题图：Kenneth Thewissen / Unsplash</span>
            <span>© 2026 拾光博客 · React 课程设计</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
