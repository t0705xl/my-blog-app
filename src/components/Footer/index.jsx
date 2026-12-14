import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Space, Tag } from 'antd';
import { GithubOutlined, WifiOutlined } from '@ant-design/icons';
import './index.css';

export default function Footer() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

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
        <div className="footer-left">
          <div className="footer-brand-row">
            <span className="site-brand-mark small">拾</span>
            <span className="footer-brand-name">拾光博客 · ShiGuang Notes</span>
            <Tag color="cyan" className="footer-pwa-tag">
              PWA Ready
            </Tag>
          </div>
          <p className="footer-desc">
            基于 React 19 + Ant Design 6 + React Router 7 + Vite 构建的客户端 Mock 博客系统，支持
            Markdown 实时排版、权限路由守卫、图表统计、暗色主题与离线访问。
          </p>
        </div>

        <div className="footer-right">
          <Space size={16} wrap className="footer-links">
            <Link to="/">文章首页</Link>
            <Link to="/archive">归档统计</Link>
            <Link to="/write">写文章</Link>
            <Link to="/about">个人中心</Link>
            <a
              href="https://github.com/t0705xl"
              target="_blank"
              rel="noreferrer"
            >
              <GithubOutlined /> GitHub
            </a>
          </Space>

          <div className="footer-meta-row">
            <span className="network-status">
              <Badge status={online ? 'success' : 'warning'} />
              <WifiOutlined />
              <span>{online ? '在线运行 · 本地持久化已开启' : '离线模式 · PWA 缓存运行中'}</span>
            </span>
            <span className="footer-copy">© 2026 拾光博客 · React 课程设计作品</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
