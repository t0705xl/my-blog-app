import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { HashRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { App as AntdApp, ConfigProvider, FloatButton, Spin, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import CommandPalette from './components/CommandPalette';
import Footer from './components/Footer';
import Header from './components/Header';
import { refreshGlass } from './components/LiquidGlass/glassTone';
import PrivateRoute from './components/PrivateRoute';
import { AuthProvider } from './context/AuthContext';
import { BlogProvider } from './context/BlogContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import Home from './pages/Home';
import { loadPostDetail } from './utils/navigation';
import './App.css';

// 按路由懒加载重型页面（Recharts 统计看板、Markdown 编辑器/渲染器等），显著降低首屏体积
const Auth = lazy(() => import('./pages/Auth'));
const PostDetail = lazy(loadPostDetail);
const WritePost = lazy(() => import('./pages/WritePost'));
const Archive = lazy(() => import('./pages/Archive'));
const About = lazy(() => import('./pages/About'));
const NotFound = lazy(() => import('./pages/NotFound'));
// 吊灯不挡首屏：页面先出来，灯随后从顶上掉下来。没加载到就不挂，不影响页面
const HangingLamp = lazy(() => import('./components/HangingLamp').catch(() => ({ default: () => null })));

function PageFallback() {
  return (
    <div className="page-loading">
      <Spin size="large" />
    </div>
  );
}

// 按路径映射页面默认标题（文章详情页由 PostDetail 按文章标题进一步覆盖）
function resolvePageTitle(pathname) {
  if (pathname === '/') return '拾光博客 · ShiGuang Notes';
  if (pathname === '/archive') return '归档与统计 · 拾光博客';
  if (pathname === '/write') return '写文章 · 拾光博客';
  if (pathname.startsWith('/edit/')) return '编辑文章 · 拾光博客';
  if (pathname === '/about') return '个人中心 · 拾光博客';
  if (pathname === '/auth') return '登录与注册 · 拾光博客';
  if (pathname.startsWith('/post/')) return '文章详情 · 拾光博客';
  return '页面未找到 · 拾光博客';
}

/** 装饰用的部件出了错就不显示，不能连累整个页面 */
class Decoration extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** 页面代码按需加载，真正显示出来以后再算一次玻璃的深浅 */
function PageShown() {
  useEffect(() => refreshGlass(), []);
  return null;
}

// 每一条历史记录离开时滚到了哪里。键里带上路径：手改地址栏产生的记录 key 都叫 default，只按 key 记会串页
const scrollPositions = new Map();

/**
 * 路由视图与页面入场动效容器
 * 权限策略：
 * - 公开路由：/ (Home)、/post/:id (PostDetail)、/auth (Auth)、* (NotFound)
 * - 私有路由（PrivateRoute 登录拦截）：/write、/edit/:id、/archive、/about
 */
function AppRoutes() {
  const { pathname, key } = useLocation();
  const navigationType = useNavigationType();
  const entry = useRef({ key, navigationType });

  useLayoutEffect(() => {
    entry.current = { key, navigationType };
  }, [key, navigationType]);

  // 打开新页面从顶部开始；按返回时回到离开的位置。只在换页时执行，同一页里改筛选条件不动滚动位置
  useLayoutEffect(() => {
    const opened = entry.current;
    let y = window.scrollY;
    const remember = () => {
      y = window.scrollY;
    };
    const target = opened.navigationType === 'POP' ? scrollPositions.get(`${opened.key} ${pathname}`) || 0 : 0;
    window.scrollTo({ top: target, left: 0, behavior: 'instant' });
    window.addEventListener('scroll', remember, { passive: true });
    return () => {
      window.removeEventListener('scroll', remember);
      // 在这一页里可能又换过地址（比如清除筛选），记到离开前最后那条历史上
      scrollPositions.set(`${entry.current.key} ${pathname}`, y);
    };
  }, [pathname]);

  useEffect(() => {
    document.title = resolvePageTitle(pathname);
    refreshGlass();
  }, [pathname]);

  return (
    <div className="app-shell">
      <Header />
      <main className="app-main">
        <div key={pathname} className="route-transition">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/post/:id" element={<PostDetail />} />
              <Route path="/auth" element={<Auth />} />

              <Route
                path="/write"
                element={
                  <PrivateRoute pageName="写文章">
                    <WritePost />
                  </PrivateRoute>
                }
              />
              <Route
                path="/edit/:id"
                element={
                  <PrivateRoute pageName="编辑文章">
                    <WritePost />
                  </PrivateRoute>
                }
              />
              <Route
                path="/archive"
                element={
                  <PrivateRoute pageName="文章归档与统计">
                    <Archive />
                  </PrivateRoute>
                }
              />
              <Route
                path="/about"
                element={
                  <PrivateRoute pageName="个人中心（我的）">
                    <About />
                  </PrivateRoute>
                }
              />

              <Route path="*" element={<NotFound />} />
            </Routes>
            <PageShown />
          </Suspense>
        </div>
      </main>
      <Footer />
      <CommandPalette />
      <FloatButton.BackTop tooltip="回到顶部" className="back-top" />
      <Decoration>
        <Suspense fallback={null}>
          <HangingLamp />
        </Suspense>
      </Decoration>
    </div>
  );
}

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'HarmonyOS Sans SC', 'MiSans', 'Noto Sans CJK SC', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif";

// Ant Design 的令牌要算透明度，不能写 CSS 变量，这里是 App.css 里同一套颜色的实际值
const PALETTE = {
  light: {
    ink: '#1a1b1e', sub: '#5f626a', line: '#e4e5e9', bg: '#ffffff', raise: '#f6f6f8', fill: '#efeff2', fillHover: '#e6e7ec',
    primary: '#141c2f', primaryHover: '#24335c', primaryActive: '#0d1321', onPrimary: '#ffffff', focus: 'rgba(58,82,136,.32)',
    danger: '#c4151c',
  },
  dark: {
    ink: '#eae8e4', sub: '#a6a7ad', line: '#3c3e45', bg: '#222326', raise: '#2b2c30', fill: '#34363b', fillHover: '#3e4047',
    primary: '#eae8e4', primaryHover: '#f6f4f1', primaryActive: '#d5d3d0', onPrimary: '#1a1b1e', focus: 'rgba(147,180,222,.4)',
    danger: '#f09a92',
  },
};

/** 根据全局 ThemeContext 动态配置 Ant Design 6 亮/暗算法与中文语言包 */
function ThemedApp() {
  const { isDark } = useTheme();
  const c = PALETTE[isDark ? 'dark' : 'light'];

  useEffect(() => {
    refreshGlass();
  }, [isDark]);

  return (
    <ConfigProvider
      locale={zhCN}
      input={{ variant: 'filled' }}
      textArea={{ variant: 'filled' }}
      select={{ variant: 'filled' }}
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: c.primary,
          colorPrimaryHover: c.primaryHover,
          colorPrimaryActive: c.primaryActive,
          colorPrimaryBg: c.fill,
          colorPrimaryBgHover: c.fillHover,
          colorPrimaryBorder: c.line,
          colorPrimaryText: c.ink,
          colorInfo: isDark ? '#7f9ac4' : '#3a5288',
          colorInfoBg: isDark ? '#26364f' : '#e9edf6',
          colorInfoBorder: 'transparent',
          colorSuccessBg: c.fill,
          colorSuccessBorder: 'transparent',
          colorError: c.danger,
          colorLink: c.ink,
          colorLinkHover: c.ink,
          colorLinkActive: c.sub,
          colorText: c.ink,
          colorTextHeading: c.ink,
          colorTextSecondary: c.sub,
          colorTextTertiary: c.sub,
          colorTextDescription: c.sub,
          colorTextPlaceholder: c.sub,
          colorIcon: c.sub,
          colorTextLightSolid: c.onPrimary,
          colorBgBase: c.bg,
          colorBgContainer: c.bg,
          colorBgElevated: isDark ? '#3a3a3a' : '#ffffff',
          colorBorder: c.line,
          colorBorderSecondary: c.line,
          colorFillTertiary: c.fill,
          colorFillSecondary: c.fillHover,
          controlItemBgActive: c.fill,
          controlItemBgActiveHover: c.fillHover,
          controlOutline: c.focus,
          borderRadius: 14,
          borderRadiusLG: 14,
          fontSize: 15,
          controlHeight: 40,
          controlHeightLG: 48,
          fontFamily: FONT_STACK,
        },
        components: {
          Button: {
            primaryShadow: 'none',
            defaultShadow: 'none',
            dangerShadow: 'none',
            defaultBg: c.fill,
            defaultBorderColor: 'transparent',
            defaultHoverBg: c.fillHover,
            defaultHoverBorderColor: 'transparent',
            defaultHoverColor: c.ink,
            defaultActiveBg: c.fillHover,
            defaultActiveBorderColor: 'transparent',
            defaultActiveColor: c.ink,
            contentFontSizeLG: 15,
          },
          Tabs: { itemSelectedColor: c.ink, inkBarColor: isDark ? '#f0c05a' : '#d17d24', itemHoverColor: c.ink, itemColor: c.sub },
          Tooltip: { colorTextLightSolid: '#ffffff', colorBgSpotlight: isDark ? '#4a4a4a' : '#1d1d1f' },
          Avatar: { colorTextLightSolid: '#ffffff' },
          Segmented: { trackBg: c.fill, itemSelectedBg: isDark ? '#565656' : '#ffffff', itemColor: c.sub },
          Table: { headerBg: 'transparent', headerSplitColor: 'transparent', rowHoverBg: c.fill, colorBgContainer: 'transparent' },
          Pagination: { itemActiveBg: c.fill, colorPrimary: c.ink, colorPrimaryHover: c.ink },
          Progress: { defaultColor: c.ink },
        },
      }}
    >
      {/* 提示要落在导航下面，不能压住它 */}
      <AntdApp message={{ top: 84 }}>
        <AuthProvider>
          <BlogProvider>
            <HashRouter>
              <AppRoutes />
            </HashRouter>
          </BlogProvider>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ThemedApp />
    </ThemeProvider>
  );
}
