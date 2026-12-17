# 拾光博客 · ShiGuang Notes（React + Ant Design 课程设计）

基于 **React 19 + Ant Design 6 + React Router 7 + Vite** 构建的现代化纯前端博客系统（Mock 数据版本）。全部业务逻辑与数据持久化均在客户端闭环完成，支持离线访问、Markdown 富格式分栏创作、时间线归档图表统计、全文搜索高亮、亮/暗主题切换与基于角色的路由权限控制。

- **在线博客地址**：https://t0705xl.github.io/my-blog-app/
- **源码仓库地址**：https://github.com/t0705xl/my-blog-app

---

## 一、演示账号与访问说明

系统内置两类角色演示账号（登录页支持「一键填入」），亦支持随时注册新账号：

| 角色 | 用户名 | 密码 | 权限说明 |
| --- | --- | --- | --- |
| 管理员（`admin`） | `admin` | `admin123` | 可访问全部受保护页面，支持发布、编辑、删除全站所有文章 |
| 普通作者（`user`） | `pigStar` | `123456` | 可访问全部受保护页面，支持发布文章，仅可编辑/删除自己发布的文章 |

> 路由权限策略：
> - **公开页面**：首页（`/`）、文章详情（`/post/:id`）、登录/注册（`/auth`）、404（`*`）
> - **私有路由（`PrivateRoute` 拦截）**：写文章（`/write`）、编辑文章（`/edit/:id`）、文章归档与统计（`/archive`）、个人中心（`/about`）。未登录访问时自动跳往 `/auth`，登录成功后自动重定向回原目标页面。

---

## 二、技术栈

- **前端框架**：React 19（函数组件、Hooks、按路由 `React.lazy` 懒加载）
- **UI 组件库**：Ant Design 6.x + `@ant-design/icons`
- **全局状态管理**：React Context API（`AuthContext`、`BlogContext`、`ThemeContext`）+ `useState`
- **前端路由**：React Router 7（`react-router-dom` `HashRouter` + `PrivateRoute` + `Navigate`）
- **Markdown 编辑与渲染**：Antd `Input.TextArea` 定制格式工具栏 + `react-markdown` + `remark-gfm`
- **数据可视化**：Recharts 3（响应式组合趋势图、分类环形图、作者活跃度柱状图）
- **构建与 PWA**：Vite 8 + `vite-plugin-pwa`（Workbox 离线预缓存 + Web App Manifest）
- **客户端持久化**：`localStorage`（登录态、用户资料、文章 CRUD、点赞、主题、草稿与搜索历史）

### 界面设计：照片 + 液态玻璃

- **每页一张题图**：首页高题图、内容页短题图、登录与 404 全屏；浅色用日落原图，暗色用同一张照片调出的夜色版，手机端用竖向裁切版（WebP，已加入 PWA 预缓存，离线也能显示）。
- **液态玻璃只用在浮动的地方**：顶部三个导航胶囊、照片上的次要按钮、吸顶的编辑器工具栏、404 透镜。Chromium 下用 SVG `feDisplacementMap` 按元素尺寸生成边缘折射（`src/components/LiquidGlass`）；其他浏览器自动退回 `backdrop-filter` 磨砂，系统开启「减少透明度」时退成实底。
- **内容一律放在实底面板上**：文章、表单、表格、图表都在从照片上升起的面板里，所有正文文字对比度 ≥ 4.5:1。
- **强调色取自照片**：浅色 `#A34B17`（日落橙），暗色 `#F0A066`；图表分类色板以强调色为第一色，在亮/暗两种底色上都通过色觉障碍区分度校验。
- 字体只用系统无衬线字体，不加载任何外部字体或图片。

> 题图：Kenneth Thewissen / Unsplash（Unsplash License）

---

## 三、已完成的核心功能（基础 100 分）

1. **阶段一 · 基础组件与页面结构**
   - 使用 Vite + React 19 初始化工程并配置 Ant Design 6 与 React Router 7。
   - 合理拆分 `Header`、`Footer`、`PostCard`、`ArchiveItem`、`PrivateRoute`、`MarkdownEditor`、`MarkdownRenderer` 等公共组件，以及 7 个页面模块。
2. **阶段二 · 状态管理与表单处理**
   - 在 `src/api/mockData.js` 设计完整用户与文章 Mock 数据结构。
   - `Auth` 页面使用 Antd `Form` 实现登录与注册表单，支持用户名格式、邮箱格式、密码长度与实时强度指示、二次确认一致性等前端验证。
   - 使用 `AuthContext`（Context API）集中管理认证与角色状态，并通过 `localStorage` 持久化。
3. **阶段三 · 文章列表与详情**
   - 首页使用 Antd `Card` 展示文章卡片，结合 `Pagination` 分页与搜索过滤。
   - 详情页展示完整 Markdown 富格式文章、预计阅读时长、浏览量自增、点赞互动、阅读进度条、目录大纲（TOC）以及上一篇/下一篇导航。
4. **阶段四 · 用户信息与文章归档**
   - `About`（“我的”）页面完整展示与编辑用户信息（覆盖昵称、内置矢量头像预设/外链、简介、详细介绍、邮箱、技术栈、兴趣及社交链接），并支持管理可操作文章及一键重置演示数据。
   - `Archive` 页面按年/月时间线分组归档，支持年份与分类筛选、折叠展开与快捷管理。
5. **阶段五 · 文章发布与编辑**
   - 集成基于 Antd `TextArea` + `react-markdown`（`remark-gfm`）的 Markdown 编辑器，提供 14 项快捷格式工具按钮、编辑/分栏/预览三模式切换、本地草稿自动保存与示例模板插入。
   - 完整实现文章发布、编辑、删除、分类选择与多标签（含自定义标签）功能。
6. **阶段六 · 路由守卫与权限控制**
   - 实现 `PrivateRoute` 保护 `/write`、`/edit/:id`、`/archive`、`/about`，未登录时通过 `<Navigate to="/auth" state={{ from: location }} replace />` 跳转并在登录后精准回跳。
   - 扩展实现 **管理员 / 普通作者角色权限控制**，普通作者越权访问他人文章编辑链接时返回 403 权限提示。

---

## 四、已完成的额外加分项（全部 6 项 + 角色权限扩展）

- [x] **响应式设计（5分）**：桌面端双栏与分栏排版，平板/移动端自动切换单栏与 `Header` 抽屉菜单（`Drawer`），390px 移动端实测零横向溢出。
- [x] **暗色主题（5分）**：基于 Ant Design 6 `theme.darkAlgorithm` 与全局 CSS 变量联动实现深色/浅色一键切换，并持久化至 `localStorage`。
- [x] **图表统计（5分）**：在 `Archive` 页面使用 Recharts 实现「月度发文与阅读活跃度趋势图」「文章分类占比环形图」「作者活跃度对比柱状图」，全面适配亮/暗双主题。
- [x] **搜索优化（5分）**：支持空格多词全文检索（覆盖标题、摘要、清洗后的 Markdown 正文、作者、分类、标签）、命中关键词 `<mark>` 高亮、正文命中上下文截取、分类/多标签交叉筛选、多维排序及搜索历史。
- [x] **动画效果（5分）**：路由切换入场淡入上滑过渡、文章卡片交错入场动画与悬停微抬升、详情页顶部阅读进度条、图表动态入场及无障碍 `prefers-reduced-motion` 适配。
- [x] **PWA 支持（5分）**：集成 `vite-plugin-pwa` 自动生成 `manifest.webmanifest` 与 Workbox `sw.js` 离线缓存，支持 HTTPS 环境下离线访问、页脚在线/离线状态提示及一键安装到桌面。
- [x] **角色权限控制（可选加分）**：区分 `admin` 与 `user` 角色，在详情页、归档页、个人中心及编辑路由中实行严格的资源归属校验。

---

## 五、项目目录结构

```text
my-blog-app/
├── public/                     # 静态图标与 PWA 资源 (favicon.svg, pwa-192x192.png, pwa-512x512.png)
├── src/
│   ├── api/
│   │   └── mockData.js         # 初始用户、个人资料模板、分类标签与 Mock 文章数据
│   ├── components/
│   │   ├── ArchiveItem/        # 归档时间轴单条文章组件
│   │   ├── Footer/             # 页脚组件（含在线/离线状态指示）
│   │   ├── Header/             # 悬浮液态玻璃导航胶囊（主题切换、PWA 安装、移动端抽屉）
│   │   ├── LiquidGlass/        # 液态玻璃容器：按尺寸生成 SVG 折射贴图，非 Chromium 退回磨砂
│   │   ├── PageHero/           # 每页顶部题图区（tall / short / full）
│   │   ├── MarkdownEditor/     # 快捷工具栏 + 分栏实时预览 Markdown 编辑器
│   │   ├── MarkdownRenderer/   # react-markdown + remark-gfm 富格式渲染器
│   │   ├── PostCard/           # 首页文章卡片（含搜索高亮与正文命中预览）
│   │   └── PrivateRoute/       # 路由守卫与角色权限组件
│   ├── context/
│   │   ├── AuthContext.jsx     # 用户认证、资料编辑与权限 Context
│   │   ├── BlogContext.jsx     # 文章 CRUD、点赞与浏览量 Context
│   │   └── ThemeContext.jsx    # 深色/浅色主题 Context
│   ├── pages/
│   │   ├── About/              # “我的”个人中心与文章管理页（需登录）
│   │   ├── Archive/            # 归档时间线与 Recharts 数据看板页（需登录）
│   │   ├── Auth/               # 登录 / 注册页（公开）
│   │   ├── Home/               # 首页列表与全文搜索页（公开）
│   │   ├── NotFound/           # 404 页面（公开）
│   │   ├── PostDetail/         # 文章详情与 TOC 目录页（公开）
│   │   └── WritePost/          # 文章发布 / 编辑页（需登录）
│   ├── utils/
│   │   ├── avatar.js           # 内置 SVG 矢量头像预设与兜底生成
│   │   ├── highlight.jsx       # 全文搜索高亮、摘要提取、目录解析工具
│   │   └── storage.js          # localStorage 安全持久化封装
│   ├── assets/hero/            # 题图（日 / 夜 × 桌面 / 手机，WebP）
│   ├── App.css                 # 双主题 CSS 变量、磨砂浮层、动效与响应式样式
│   ├── App.jsx                 # 根组件、主题配置与路由表
│   ├── index.css               # 全局基础重置样式
│   └── main.jsx                # 入口文件与 PWA Service Worker 注册
├── index.html
├── package.json
└── vite.config.js
```

---

## 六、本地运行与打包部署

```bash
# 1. 安装依赖
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 代码规范检查
npm run lint

# 4. 生产环境打包（输出至 dist/，同时生成 PWA Service Worker）
npm run build

# 5. 本地预览生产构建
npm run preview
```

### 静态部署说明

- 项目在 `vite.config.js` 中配置了 `base: './'` 并使用 `HashRouter`，打包后的 `dist/` 目录可直接部署至 **GitHub Pages**、Cloudflare Pages、Vercel 或任意云服务器 Nginx 静态目录，无需额外服务端伪静态重写即可保证任意路由刷新不出现 404。
