import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Button, Divider, Drawer, Dropdown, Tooltip, App as AntdApp } from 'antd';
import {
  BookOutlined,
  CloudDownloadOutlined,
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
import LiquidGlass from '../LiquidGlass';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { FALLBACK_AVATAR } from '../../utils/avatar';
import { SEAL_PATH, SEAL_VIEWBOX } from './sealPath';
import './index.css';

const NAV_ITEMS = [
  { key: '/', label: '首页', icon: <HomeOutlined />, protected: false },
  { key: '/archive', label: '归档统计', icon: <BookOutlined />, protected: true },
  { key: '/write', label: '写文章', icon: <EditOutlined />, protected: true },
  { key: '/about', label: '我的', icon: <UserOutlined />, protected: true },
];

// 胶囊下沿（距顶 12px + 高 46px）再留 4px：内容面板升到这里时，导航切换为「浮在内容上」的样式
const CAPSULE_BOTTOM = 62;

/** 拾光印章矢量图标（页眉品牌、抽屉标题与页脚复用） */
export function SealMark({ className = '' }) {
  return (
    <svg className={`site-brand-mark ${className}`.trim()} viewBox={SEAL_VIEWBOX} aria-hidden="true">
      <rect width="128" height="128" rx="30" className="seal-bg" />
      <path d={SEAL_PATH} className="seal-fg" />
    </svg>
  );
}

/**
 * 全站悬浮液态玻璃页眉
 * - 桌面端呈三枚独立液态玻璃胶囊（品牌 / 滑动透镜主导航 / 主题与用户工具区）
 * - 移动端自动切换为磨砂侧滑抽屉，并集成 PWA 一键安装入口
 */
export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { currentUser, isAuthenticated, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const [lens, setLens] = useState({ x: 0, w: 0 });
  const trackRef = useRef(null);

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

  // 照片区在顶部时胶囊用白字；内容面板升到胶囊下方后切换为深字 + 更实的玻璃
  useEffect(() => {
    const update = () => {
      const edge = document.querySelector('.page-sheet') || document.querySelector('.page-hero');
      if (!edge) {
        setScrolled(window.scrollY > 0);
        return;
      }
      const rect = edge.getBoundingClientRect();
      const top = edge.classList.contains('page-sheet') ? rect.top : rect.bottom;
      setScrolled(top < CAPSULE_BOTTOM);
    };
    update();
    const raf = requestAnimationFrame(update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [location.pathname]);

  const isRouteActive = useCallback(
    (key) => {
      if (key === '/') return location.pathname === '/' || location.pathname.startsWith('/post/');
      if (key === '/write') {
        return location.pathname === '/write' || location.pathname.startsWith('/edit/');
      }
      return location.pathname === key;
    },
    [location.pathname]
  );

  // 当前导航项下方的「透镜」：量出激活项的位置，用 transform 平滑滑过去
  useLayoutEffect(() => {
    const measure = () => {
      const active = trackRef.current?.querySelector('.site-nav-link.is-active');
      setLens(active ? { x: active.offsetLeft, w: active.offsetWidth } : { x: 0, w: 0 });
    };
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready?.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [location.pathname, isAuthenticated]);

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

  const displayName = currentUser?.profile?.name || currentUser?.username || '';
  // 胶囊及抽屉旁已展示独立角色徽章，剔除昵称尾部冗余的「（管理员）」后缀
  const compactDisplayName = isAdmin
    ? displayName.replace(/[（(]管理员[）)]$/, '').trim() || displayName
    : displayName;

  const userMenuItems = [
    {
      key: 'profile-header',
      label: (
        <div className="header-dropdown-info">
          <div className="header-dropdown-name">{displayName}</div>
          <div className="header-dropdown-meta">
            @{currentUser?.username} · {isAdmin ? '管理员' : '作者'}
          </div>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'about',
      icon: <UserOutlined />,
      label: '个人中心',
      onClick: () => navigate('/about'),
    },
    {
      key: 'write',
      icon: <EditOutlined />,
      label: '写文章',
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
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="site-header-inner">
        <LiquidGlass className="header-cap header-cap--brand">
          <Link to="/" className="site-brand" aria-label="拾光博客首页">
            <SealMark />
            <span className="site-brand-title">拾光博客</span>
          </Link>
        </LiquidGlass>

        <LiquidGlass as="nav" className="header-cap header-cap--nav site-nav-desktop" aria-label="主导航">
          <div className="nav-track" ref={trackRef}>
            <span
              className="nav-lens"
              aria-hidden="true"
              style={{
                width: lens.w,
                transform: `translateX(${lens.x}px)`,
                opacity: lens.w ? 1 : 0,
              }}
            />
            {NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.key);
              return (
                <Link
                  key={item.key}
                  to={item.key}
                  className={`site-nav-link ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span>{item.label}</span>
                  {item.protected && !isAuthenticated && (
                    <Tooltip title="登录后才能访问">
                      <LockOutlined className="nav-lock-icon" />
                    </Tooltip>
                  )}
                </Link>
              );
            })}
          </div>
        </LiquidGlass>

        <LiquidGlass className="header-cap header-cap--tools site-header-actions">
          {installPrompt && (
            <Tooltip title="安装到桌面，断网也能看">
              <button type="button" onClick={handleInstallPwa} className="cap-text-btn pwa-install-btn">
                <CloudDownloadOutlined />
                <span className="hide-below-lg">安装应用</span>
              </button>
            </Tooltip>
          )}

          <Tooltip title={isDark ? '切换到浅色' : '切换到暗色'}>
            <Button
              type="text"
              shape="circle"
              icon={isDark ? <SunOutlined /> : <MoonOutlined />}
              onClick={toggleTheme}
              className="cap-icon-btn theme-toggle-btn"
              aria-label="切换明暗主题"
            />
          </Tooltip>

          <div className="header-user-desktop">
            {isAuthenticated ? (
              <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
                <button type="button" className="user-pill-btn">
                  <Avatar size={28} src={currentUser?.profile?.avatar || FALLBACK_AVATAR} icon={<UserOutlined />} />
                  <span className="user-pill-name hide-below-lg">{compactDisplayName}</span>
                  <span className={`role-mini-tag hide-below-lg ${isAdmin ? 'is-admin' : ''}`}>
                    {isAdmin ? '管理员' : '作者'}
                  </span>
                </button>
              </Dropdown>
            ) : (
              <button type="button" onClick={() => navigate('/auth')} className="cap-text-btn login-entry-btn">
                <LoginOutlined />
                <span>登录 / 注册</span>
              </button>
            )}
          </div>

          <Button
            type="text"
            shape="circle"
            icon={<MenuOutlined />}
            className="cap-icon-btn mobile-menu-trigger"
            onClick={() => setDrawerOpen(true)}
            aria-label="打开导航菜单"
          />
        </LiquidGlass>
      </div>

      {/* 移动端抽屉导航（磨砂玻璃面板） */}
      <Drawer
        title={
          <div className="drawer-brand-title">
            <SealMark className="small" />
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
              <Avatar size={44} src={currentUser?.profile?.avatar || FALLBACK_AVATAR} icon={<UserOutlined />} />
              <div className="drawer-user-meta">
                <div className="drawer-user-name">{compactDisplayName}</div>
                <span className={`role-mini-tag ${isAdmin ? 'is-admin' : ''}`}>{isAdmin ? '管理员' : '普通作者'}</span>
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
              登录 / 注册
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
                  {item.protected && !isAuthenticated && <LockOutlined className="nav-lock-icon" />}
                </button>
              );
            })}
          </div>

          <Divider style={{ margin: '16px 0' }} />

          <div className="drawer-footer-actions">
            <Button block icon={isDark ? <SunOutlined /> : <MoonOutlined />} onClick={toggleTheme}>
              {isDark ? '切换到浅色' : '切换到暗色'}
            </Button>

            {installPrompt && (
              <Button block icon={<CloudDownloadOutlined />} onClick={handleInstallPwa}>
                安装应用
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
