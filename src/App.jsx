import { lazy, Suspense } from 'react';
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

/**
 * 路由视图与页面入场动效容器
 * 权限策略：
 * - 公开路由：/ (Home)、/post/:id (PostDetail)、/auth (Auth)、* (NotFound)
 * - 私有路由（PrivateRoute 登录拦截）：/write、/edit/:id、/archive、/about
 */
function AppRoutes() {
  const location = useLocation();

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
      <FloatButton.BackTop tooltip="回到顶部" />
    </div>
  );
}

/**
 * 根据全局 ThemeContext 动态配置 Ant Design 6 亮/暗算法与中文语言包
 */
function ThemedApp() {
  const { isDark } = useTheme();

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: isDark ? '#2DD4BF' : '#0F6B63',
          colorInfo: isDark ? '#38BDF8' : '#0284C7',
          borderRadius: 10,
          colorBgBase: isDark ? '#0C1016' : '#FFFDF9',
          colorBgContainer: isDark ? '#131A23' : '#FFFDF9',
          fontFamily:
            "'Inter', -apple-system, BlinkMacSystemFont, 'Noto Sans CJK SC', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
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
