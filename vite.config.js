import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// https://vite.dev/config/
export default defineConfig({
  // 使用相对路径，确保在 GitHub Pages 子路径或任意静态服务器下均可直接运行
  base: './',
  // 拆分 React 核心与 Recharts 图表依赖，既提升缓存命中率又不破坏 Antd 页面级组件的按路由懒加载
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/react-router')) {
            return 'vendor-react';
          }
          if (id.includes('/recharts/') || id.includes('/d3-')) {
            return 'vendor-recharts';
          }
          return undefined;
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // 静态图标已由 workbox.globPatterns 统一覆盖，关闭重复注入以保持预缓存清单零冗余
      includeManifestIcons: false,
      manifest: {
        name: '拾光博客 · ShiGuang Notes',
        short_name: '拾光博客',
        description:
          '基于 React 19 + Ant Design 6 的客户端博客系统，支持 Markdown 实时预览、图表统计、暗色模式与离线阅读。',
        theme_color: '#F5F3EE',
        background_color: '#F5F3EE',
        display: 'standalone',
        lang: 'zh-CN',
        start_url: './',
        scope: './',
        icons: [
          {
            src: './pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: './pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: './pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webp}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});
