import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { App as AntdApp, ConfigProvider, FloatButton, Spin, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import Footer from './components/Footer';
import Header from './components/Header';
import PrivateRoute from './components/PrivateRoute';
import { AuthProvider } from './context/AuthContext';
import { BlogProvider } from './context/BlogContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import Home from './pages/Home';
import './App.css';

// 按路由懒加载重型页面（Recharts 统计看板、Markdown 编辑器/渲染器等），显著降低首屏体积
const Auth = lazy(() => import('./pages/Auth'));
const PostDetail = lazy(() => import('./pages/PostDetail'));
const WritePost = lazy(() => import('./pages/WritePost'));
const Archive = lazy(() => import('./pages/Archive'));
const About = lazy(() => import('./pages/About'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageFallback() {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '48vh',
      }}
    >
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

/**
 * 路由视图与页面入场动效容器
 * 权限策略：
 * - 公开路由：/ (Home)、/post/:id (PostDetail)、/auth (Auth)、* (NotFound)
 * - 私有路由（PrivateRoute 登录拦截）：/write、/edit/:id、/archive、/about
 */
function AppRoutes() {
  const location = useLocation();

  // 切换路由时自动回到页面顶部并同步浏览器标签标题
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.title = resolvePageTitle(location.pathname);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <Header />
      <main className="app-main">
        <div key={location.pathname} className="route-transition">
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
          </Suspense>
        </div>
      </main>
      <Footer />
      <FloatButton.BackTop tooltip="回到顶部" className="liquid-glass back-top-glass" />
    </div>
  );
}

/**
 * 根据全局 ThemeContext 动态配置 Ant Design 6 亮/暗算法与中文语言包
 */
const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'HarmonyOS Sans SC', 'MiSans', 'Noto Sans CJK SC', 'Microsoft YaHei UI', 'Microsoft YaHei', sans-serif";

function ThemedApp() {
  const { isDark } = useTheme();
  const accent = isDark ? '#F0A066' : '#A34B17';

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: accent,
          colorInfo: accent,
          colorLink: accent,
          borderRadius: 12,
          colorBgBase: isDark ? '#0F1012' : '#F5F3EE',
          colorBgContainer: isDark ? '#18191C' : '#FFFFFF',
          colorBgElevated: isDark ? '#1F2024' : '#FFFFFF',
          // 暗色下强调色偏亮，主按钮文字改用深墨色才能达到 AA 对比度
          colorTextLightSolid: isDark ? '#1A1208' : '#FFFFFF',
          fontFamily: FONT_STACK,
        },
        components: {
          Button: { primaryShadow: 'none', defaultShadow: 'none', dangerShadow: 'none' },
          Tabs: { itemSelectedColor: accent, inkBarColor: accent, itemHoverColor: accent },
          Tooltip: { colorTextLightSolid: '#FFFFFF' },
          Avatar: { colorTextLightSolid: '#FFFFFF' },
          Badge: { colorTextLightSolid: '#FFFFFF' },
        },
      }}
    >
      <AntdApp message={{ top: 76 }}>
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
