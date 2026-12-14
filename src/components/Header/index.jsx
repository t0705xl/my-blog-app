import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Avatar,
  Button,
  Divider,
  Drawer,
  Dropdown,
  Space,
  Tag,
  Tooltip,
  App as AntdApp,
} from 'antd';
import {
  BookOutlined,
  CloudDownloadOutlined,
  CrownOutlined,
  EditOutlined,
  HomeOutlined,
  LockOutlined,
  LoginOutlined,
  LogoutOutlined,
  MenuOutlined,
  MoonOutlined,
  SunOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { FALLBACK_AVATAR } from '../../utils/avatar';
import './index.css';

const NAV_ITEMS = [
  { key: '/', label: '首页', icon: <HomeOutlined />, protected: false },
  { key: '/archive', label: '归档统计', icon: <BookOutlined />, protected: true },
  { key: '/write', label: '写文章', icon: <EditOutlined />, protected: true },
  { key: '/about', label: '我的', icon: <UserOutlined />, protected: true },
];

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { currentUser, isAuthenticated, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  // 监听 PWA 安装事件（支持一键安装到桌面）
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      message.success('已成功安装「拾光博客」桌面应用');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [message]);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result?.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleLogout = () => {
    logout();
    setDrawerOpen(false);
    message.info('已安全退出登录');
    navigate('/');
  };

  const isRouteActive = (key) => {
    if (key === '/') return location.pathname === '/' || location.pathname.startsWith('/post/');
    if (key === '/write') {
      return location.pathname === '/write' || location.pathname.startsWith('/edit/');
    }
    return location.pathname === key;
  };

  const userMenuItems = [
    {
      key: 'profile-header',
      label: (
        <div className="header-dropdown-info">
          <div className="header-dropdown-name">
            {currentUser?.profile?.name || currentUser?.username}
          </div>
          <div className="header-dropdown-meta">
            @{currentUser?.username} · {isAdmin ? '管理员权限' : '作者权限'}
          </div>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'about',
      icon: <UserOutlined />,
      label: '个人中心与文章管理',
      onClick: () => navigate('/about'),
    },
    {
      key: 'write',
      icon: <EditOutlined />,
      label: '撰写新文章',
      onClick: () => navigate('/write'),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      danger: true,
      onClick: handleLogout,
    },
  ];

  return (
    <header className="site-header">
      <div className="site-header-inner">
        {/* 左侧品牌 Logo */}
        <Link to="/" className="site-brand" aria-label="拾光博客首页">
          <span className="site-brand-mark" aria-hidden="true">
            拾
          </span>
          <span className="site-brand-text">
            <span className="site-brand-title">拾光博客</span>
            <span className="site-brand-sub">SHIGUANG NOTES</span>
          </span>
        </Link>

        {/* 中间桌面导航 */}
        <nav className="site-nav-desktop" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(item.key);
            return (
              <Link
                key={item.key}
                to={item.key}
                className={`site-nav-link ${active ? 'is-active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.protected && !isAuthenticated && (
                  <Tooltip title="该页面需要登录后访问">
                    <LockOutlined className="nav-lock-icon" />
                  </Tooltip>
                )}
              </Link>
            );
          })}
        </nav>

        {/* 右侧工具与用户区 */}
        <div className="site-header-actions">
          {installPrompt && (
            <Tooltip title="安装为桌面 PWA 应用，支持离线阅读">
              <Button
                type="default"
                size="small"
                icon={<CloudDownloadOutlined />}
                onClick={handleInstallPwa}
                className="pwa-install-btn"
              >
                <span className="hide-on-xs">安装应用</span>
              </Button>
            </Tooltip>
          )}

          <Tooltip title={isDark ? '切换至浅色主题' : '切换至暗色主题'}>
            <Button
              type="text"
              shape="circle"
              icon={isDark ? <SunOutlined /> : <MoonOutlined />}
              onClick={toggleTheme}
              className="theme-toggle-btn"
              aria-label="切换明暗主题"
            />
          </Tooltip>

          <div className="header-user-desktop">
            {isAuthenticated ? (
              <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
                <button type="button" className="user-pill-btn">
                  <Avatar
                    size={30}
                    src={currentUser?.profile?.avatar || FALLBACK_AVATAR}
                    icon={<UserOutlined />}
                  />
                  <span className="user-pill-name">
                    {currentUser?.profile?.name || currentUser?.username}
                  </span>
                  {isAdmin && (
                    <Tag color="gold" className="role-mini-tag" icon={<CrownOutlined />}>
                      管理员
                    </Tag>
                  )}
                </button>
              </Dropdown>
            ) : (
              <Button
                type="primary"
                icon={<LoginOutlined />}
                onClick={() => navigate('/auth')}
                className="login-entry-btn"
              >
                登录 / 注册
              </Button>
            )}
          </div>

          {/* 移动端菜单按钮 */}
          <Button
            type="text"
            icon={<MenuOutlined />}
            className="mobile-menu-trigger"
            onClick={() => setDrawerOpen(true)}
            aria-label="打开导航菜单"
          />
        </div>
      </div>

      {/* 移动端响应式抽屉导航 */}
      <Drawer
        title={
          <div className="drawer-brand-title">
            <span className="site-brand-mark small">拾</span>
            <span>拾光博客</span>
          </div>
        }
        placement="right"
        size="default"
        styles={{ wrapper: { width: 280 } }}
        onClose={() => setDrawerOpen(false)}
        open={drawerOpen}
      >
        <div className="drawer-content">
          {isAuthenticated ? (
            <div className="drawer-user-card">
              <Avatar
                size={44}
                src={currentUser?.profile?.avatar || FALLBACK_AVATAR}
                icon={<UserOutlined />}
              />
              <div className="drawer-user-meta">
                <div className="drawer-user-name">
                  {currentUser?.profile?.name || currentUser?.username}
                </div>
                <Space size={4}>
                  <Tag color={isAdmin ? 'gold' : 'cyan'} style={{ marginInlineEnd: 0 }}>
                    {isAdmin ? '管理员' : '普通作者'}
                  </Tag>
                </Space>
              </div>
            </div>
          ) : (
            <Button
              type="primary"
              block
              size="large"
              icon={<LoginOutlined />}
              onClick={() => {
                setDrawerOpen(false);
                navigate('/auth');
              }}
            >
              登录 / 注册账号
            </Button>
          )}

          <Divider style={{ margin: '16px 0' }} />

          <div className="drawer-nav-list">
            {NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`drawer-nav-item ${active ? 'is-active' : ''}`}
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate(item.key);
                  }}
                >
                  <span className="drawer-nav-left">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.protected && !isAuthenticated && (
                    <LockOutlined className="nav-lock-icon" />
                  )}
                </button>
              );
            })}
          </div>

          <Divider style={{ margin: '16px 0' }} />

          <div className="drawer-footer-actions">
            <Button
              block
              icon={isDark ? <SunOutlined /> : <MoonOutlined />}
              onClick={toggleTheme}
            >
              {isDark ? '切换为浅色模式' : '切换为暗色模式'}
            </Button>

            {installPrompt && (
              <Button block icon={<CloudDownloadOutlined />} onClick={handleInstallPwa}>
                安装 PWA 离线应用
              </Button>
            )}

            {isAuthenticated && (
              <Button block danger icon={<LogoutOutlined />} onClick={handleLogout}>
                退出登录
              </Button>
            )}
          </div>
        </div>
      </Drawer>
    </header>
  );
}
