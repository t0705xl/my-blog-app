import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Button, Divider, Drawer, Dropdown, Tooltip, App as AntdApp } from 'antd';
import {
  CloudDownloadOutlined,
  EditOutlined,
  LockOutlined,
  LoginOutlined,
  LogoutOutlined,
  MenuOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { LampIcon, Wordmark } from '../Brand';
import LiquidGlass from '../LiquidGlass';
import { refreshGlass, watchGlass } from '../LiquidGlass/glassTone';
import { useGlassLens } from '../LiquidGlass/useGlassLens';
import { cutVeil } from '../LiquidGlass/veil';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { FALLBACK_AVATAR } from '../../utils/avatar';
import { shortName } from '../../utils/time';
import { ArchiveIcon, HomeIcon, PenIcon, PersonIcon, SearchIcon } from './icons';
import './index.css';

const NAV_ITEMS = [
  { key: '/', label: '首页', icon: <HomeIcon />, protected: false },
  { key: '/archive', label: '归档', icon: <ArchiveIcon />, protected: true },
  { key: '/write', label: '写文章', icon: <PenIcon />, protected: true },
  { key: '/about', label: '我的', icon: <PersonIcon />, protected: true },
];

/** 当前路径属于哪个导航项；文章页算在首页下面 */
function activeIndexOf(pathname) {
  if (pathname === '/' || pathname.startsWith('/post/')) return 0;
  if (pathname.startsWith('/edit/')) return 2;
  return NAV_ITEMS.findIndex((item) => item.key === pathname);
}

/** 主导航：一条液态玻璃，选中块可以点，也可以按住拖 */
function GlassNav({ className, withIcons = false, activeIndex, onPick, guest, onItemClick }) {
  const { rootRef, lensRef } = useGlassLens({ active: activeIndex, onPick });
  return (
    <LiquidGlass
      as={withIcons ? 'div' : 'nav'}
      ref={rootRef}
      adaptive
      className={`glass-segment ${className}`}
      aria-label={withIcons ? undefined : '主导航'}
    >
      <i className="glass-lens is-live" ref={lensRef} />
      {NAV_ITEMS.map((item, i) => (
        <Link
          key={item.key}
          to={item.key}
          data-seg=""
          draggable={false}
          className="nav-link"
          aria-current={i === activeIndex ? 'page' : undefined}
          onClick={(e) => onItemClick?.(e, i)}
        >
          {withIcons && item.icon}
          <span>{item.label}</span>
          {item.protected && guest && !withIcons && (
            <Tooltip title="登录后才能访问">
              <LockOutlined className="nav-lock-icon" />
            </Tooltip>
          )}
        </Link>
      ))}
    </LiquidGlass>
  );
}

/**
 * 全站悬浮液态玻璃页眉
 * - 桌面端三块玻璃：字标、主导航、工具区（搜索、主题、账号）
 * - 手机上主导航移到底部；右上角的菜单打开抽屉，里面有账号、主题、安装和退出
 */
export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { currentUser, isAuthenticated, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const headerRef = useRef(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [tabsOpen, setTabsOpen] = useState(false);
  const activeIndex = activeIndexOf(location.pathname);
  const onArticle = location.pathname.startsWith('/post/');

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

  // 玻璃按底下的内容换深浅；换页、登录状态变化后重算
  useEffect(() => watchGlass(), []);
  useEffect(() => cutVeil(headerRef.current), []);
  useEffect(() => {
    const frame = requestAnimationFrame(refreshGlass);
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, isAuthenticated, tabsOpen]);

  // 手机上读文章时底部导航收成一颗，点一下展开，一滚动又收起来
  useEffect(() => {
    if (!tabsOpen) return undefined;
    const close = () => setTabsOpen(false);
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [tabsOpen]);

  const handlePick = useCallback(
    (i) => {
      if (NAV_ITEMS[i]) navigate(NAV_ITEMS[i].key);
    },
    [navigate]
  );

  const handleNavClick = (e, i) => {
    if (NAV_ITEMS[i].key === location.pathname) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const tabsCollapsed = onArticle && !tabsOpen;
  const handleTabClick = (e, i) => {
    if (tabsCollapsed) {
      e.preventDefault();
      setTabsOpen(true);
      return;
    }
    setTabsOpen(false);
    handleNavClick(e, i);
  };

  const openSearch = () => {
    setTabsOpen(false);
    navigate('/', { state: { keep: true, focusSearch: Date.now() } });
  };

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
  const compactDisplayName = shortName(displayName);
  const themeLabel = isDark ? '切换到浅色' : '切换到深色';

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
    <>
      <header className="site-header" ref={headerRef}>
        <div className="wrap site-header-inner">
          <LiquidGlass as={Link} to="/" adaptive className="header-brand" aria-label="拾光博客，回到首页" onClick={(e) => handleNavClick(e, 0)}>
            <Wordmark height={21} />
            <span aria-hidden="true">博客</span>
          </LiquidGlass>

          <GlassNav
            className="header-nav"
            activeIndex={activeIndex}
            guest={!isAuthenticated}
            onPick={handlePick}
            onItemClick={handleNavClick}
          />

          <LiquidGlass adaptive className="header-tools">
            {installPrompt && (
              <Tooltip title="安装到桌面，断网也能看">
                <button type="button" onClick={handleInstallPwa} className="tool-btn pwa-install-btn hide-on-mobile">
                  <CloudDownloadOutlined />
                  <span className="hide-below-lg">安装应用</span>
                </button>
              </Tooltip>
            )}
            <button
              type="button"
              className="tool-btn hide-on-mobile"
              onClick={() => window.dispatchEvent(new CustomEvent('shiguang:open-cmd'))}
              aria-label="快速搜索与命令（⌘K）"
              title="快速搜索（⌘K）"
            >
              <SearchIcon />
            </button>
            <button type="button" className="tool-btn theme-toggle-btn" onClick={(e) => toggleTheme(e)} aria-label={themeLabel} title={themeLabel}>
              <LampIcon />
            </button>
            {isAuthenticated ? (
              <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" trigger={['click']}>
                <button type="button" className="tool-btn user-pill-btn hide-on-mobile" aria-label={`账号：${compactDisplayName}`}>
                  <Avatar size={26} src={currentUser?.profile?.avatar || FALLBACK_AVATAR} icon={<UserOutlined />} />
                  <span className="user-pill-name hide-below-lg">{compactDisplayName}</span>
                  <span className="user-pill-role hide-below-lg">{isAdmin ? '管理员' : '作者'}</span>
                </button>
              </Dropdown>
            ) : (
              <button type="button" onClick={() => navigate('/auth')} className="tool-btn login-entry-btn hide-on-mobile">
                登录 / 注册
              </button>
            )}
            <button type="button" className="tool-btn mobile-menu-trigger" onClick={() => setDrawerOpen(true)} aria-label="打开导航菜单">
              <MenuOutlined />
            </button>
          </LiquidGlass>
        </div>
      </header>

      {/* 手机底部导航 */}
      <nav className={`tab-bar ${tabsCollapsed ? 'is-collapsed' : ''} ${onArticle && tabsOpen ? 'is-open' : ''}`} aria-label="底部导航">
        <GlassNav
          withIcons
          className="tab-bar-main"
          activeIndex={activeIndex}
          guest={!isAuthenticated}
          onPick={handlePick}
          onItemClick={handleTabClick}
        />
        <LiquidGlass as="button" type="button" adaptive className="tab-bar-search" onClick={openSearch} aria-label="搜索文章">
          <SearchIcon />
        </LiquidGlass>
      </nav>

      {/* 移动端抽屉导航（磨砂玻璃面板） */}
      <Drawer
        title={
          <div className="drawer-brand-title">
            <Wordmark height={20} />
            <span>博客</span>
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
                <span>{isAdmin ? '管理员' : '普通作者'}</span>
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
            {NAV_ITEMS.map((item, i) => {
              const active = i === activeIndex;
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
            <Button block icon={<LampIcon />} onClick={toggleTheme}>
              {themeLabel}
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
    </>
  );
}
