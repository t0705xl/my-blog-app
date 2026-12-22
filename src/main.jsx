import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App.jsx';

// 注册 PWA Service Worker，支持离线访问与桌面安装
// 返回时的滚动位置由 App 自己恢复
window.history.scrollRestoration = 'manual';

registerSW({ immediate: true });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
