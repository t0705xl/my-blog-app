# 拾光博客 · ShiGuang Notes

基于 **React 19 + Ant Design 6 + React Router 7 + Vite 8** 构建的纯前端个人博客应用。所有业务数据与状态均通过本地 Mock 数据源与 `localStorage` 在客户端闭环持久化，开箱即用，支持离线访问、Markdown 分栏实时创作、交互式归档统计、全文检索高亮、日落/夜色双主题切换与基于角色的路由权限控制。

- **在线体验**：https://t0705xl.github.io/my-blog-app/
- **源码仓库**：https://github.com/t0705xl/my-blog-app

---

## 一、界面设计：照片题图 + 液态玻璃

- **贯通全站的日落 / 夜色题图**：首页高题图、内容页短题图、登录与 404 全屏；浅色使用日落原图，暗色使用同一照片调制的夜色版，移动端采用竖向裁切版（WebP，已纳入 PWA 离线预缓存）。
- **克制的液态玻璃层次**：仅用于顶部三枚悬浮导航胶囊、照片上的次要按钮、吸顶编辑器工具栏及 404 透镜。Chromium 内核通过 SVG `feDisplacementMap` 按元素实时尺寸生成边缘折射（`src/components/LiquidGlass`）；其他浏览器自动回退为 `backdrop-filter` 磨砂；系统开启「减少透明度」时动态切换为实底并持续监听偏好变更。
- **高对比度的实底阅读面板**：文章列表、正文、表单、表格与图表全部承载在从题图上升起的实底面板中，所有正文与关键控件均通过 WCAG AA（≥ 4.5:1）对比度校验。
- **源自照片的色彩系统**：主强调色取自日落光晕（浅色 `#A34B17` / 暗色 `#F0A066`），图表分类色板在双主题下均通过色觉障碍区分度验证；全站采用系统无衬线字体，不依赖任何外部字体或第三方图床。

> 题图摄影：Kenneth Thewissen / Unsplash（Unsplash License）

---

## 二、核心功能

### 阅读与内容检索
- **首页文章流**：基于 Ant Design `Card` 与 `Pagination` 实现分页阅读，侧边栏提供热门阅读榜、多选标签云与分类聚合。
- **全文检索与高亮**：支持空格多词组合搜索（覆盖标题、摘要、清洗后的 Markdown 正文、作者、分类与标签），自动高亮命中关键词、截取干净的正文上下文片段，并支持分类/多标签交叉筛选、多维排序与本地搜索历史。
- **文章详情页**：完整渲染 GFM 富格式 Markdown（表格、任务列表、引用与一键复制深色代码块），集成顶部实时阅读进度条、随滚动联动的右侧悬浮目录（TOC）、浏览量统计、点赞互动、链接分享以及上下篇导航；点击分类面包屑或标签可直达首页对应筛选视图。

### 创作与个人空间
- **分栏实时 Markdown 编辑器**：内置 14 项快捷格式工具按钮（吸顶液态玻璃工具栏）与示例模板一键插入，支持「编辑 / 分栏 / 预览」三模式切换、实时字数与阅读时长估算、从正文一键提取摘要及本地草稿自动保存。
- **文章发布、编辑与删除**：支持选择文章分类与多标签（回车即建自定义标签），修改后实时同步更新全站列表、归档统计与个人中心。
- **个人中心（我的）**：支持查看与编辑完整个人资料（含 6 款离线矢量 SVG 头像预设与自定义 URL 预览，修改昵称自动同步名下文章署名）、集中管理名下/全站文章及一键重置演示数据。

### 归档与数据看板
- **多维交互图表**：基于 Recharts 3 构建「月度发文与阅读活跃度趋势组合图」「文章分类占比环形图」「作者活跃度对比柱状图」，完整适配亮/暗双主题坐标轴、磨砂 Tooltip 与键盘焦点轮廓。
- **按年 / 月时间线归档**：按年份与月份严格降序折叠展示，支持年份与分类联动筛选及文章快捷编辑、删除。

### 认证与权限控制
- **账号登录与注册**：基于 Ant Design `Form` 实现完整前端校验（用户名长度、邮箱格式、密码实时强度进度条、两次密码一致性校验），登录状态通过 Context API 与 `localStorage` 持久化。
- **私有路由守卫（`PrivateRoute`）**：受保护页面（`/write`、`/edit/:id`、`/archive`、`/about`）在未登录访问时自动拦截至 `/auth` 并提示来源页面，登录或注册成功后自动回跳原目标路由。
- **角色访问控制（RBAC）**：区分管理员（`admin`）与普通作者（`user`），编辑路由与管理操作严格校验资源归属，普通用户越权编辑他人文章时返回 403 权限拦截页。

---

## 三、体验与工程特性

- **多端响应式适配**：桌面端采用双栏及左右分栏布局，平板与手机端（390px 视口实测零横向溢出）自动切换单栏排版与 `Header` 侧滑抽屉菜单（`Drawer`）。
- **亮 / 暗双主题切换**：联动 Ant Design 6 `theme.darkAlgorithm`、全局 CSS 变量及 `<meta name="theme-color">`，一键切换并本地持久化。
- **微动效与无障碍支持**：路由切换淡入上滑过渡、导航激活透镜滑动、卡片交错入场与阅读进度条；全面适配 `prefers-reduced-motion`、`prefers-reduced-transparency` 与键盘 `:focus-visible` 焦点轮廓。
- **PWA 离线可用与安装**：集成 `vite-plugin-pwa` 自动生成 `manifest.webmanifest` 与 Workbox `sw.js` 离线预缓存，支持 HTTPS 环境下断网阅读、页脚实时在线/离线状态指示与一键安装到桌面。
- **性能与代码质量**：路由级 `React.lazy` 懒加载、`vendor-react` / `vendor-recharts` 独立分包缓存、Oxlint 静态检查 0 错误 0 警告。

---

## 四、演示账号与路由说明

系统内置两组演示账号（登录页支持「一键填入」），也可以随时注册新账号：

| 角色 | 用户名 | 密码 | 权限说明 |
| --- | --- | --- | --- |
| 管理员（`admin`） | `admin` | `admin123` | 可访问全部受保护页面，支持发布、编辑、删除全站所有文章 |
| 普通作者（`user`） | `pigStar` | `123456` | 可访问全部受保护页面，支持发布文章，仅可编辑/删除自己发布的文章 |

- **公开路由**：首页（`/`）、文章详情（`/post/:id`）、登录/注册（`/auth`）、404（`*`）
- **受保护路由**：写文章（`/write`）、编辑文章（`/edit/:id`）、归档与统计（`/archive`）、个人中心（`/about`）

---

## 五、技术栈

| 维度 | 选型 |
| --- | --- |
| 前端框架 | React 19（函数组件、Hooks、`React.lazy` 路由懒加载） |
| UI 组件库 | Ant Design 6 + `@ant-design/icons` |
| 状态管理 | React Context API（`ThemeContext`、`AuthContext`、`BlogContext`） |
| 路由系统 | React Router 7（`HashRouter` + `PrivateRoute`） |
| Markdown 引擎 | `react-markdown` + `remark-gfm` |
| 数据可视化 | Recharts 3 |
| 构建与离线化 | Vite 8 + `vite-plugin-pwa`（Workbox） |
| 代码规范与持久化 | Oxlint + `localStorage` |

---

## 六、项目目录结构

```text
my-blog-app/
├── public/                     # 静态图标与 PWA 资源 (favicon.svg, apple-touch-icon.png, pwa-192/512.png)
├── src/
│   ├── api/
│   │   └── mockData.js         # 初始演示账号、个人资料模板、分类标签与 Mock 文章数据
│   ├── assets/hero/            # 题图资源（日落/夜色 × 桌面/移动端，WebP）
│   ├── components/
│   │   ├── ArchiveItem/        # 归档时间线单条文章组件
│   │   ├── Footer/             # 页脚组件（含在线/离线状态指示与仓库入口）
│   │   ├── Header/             # 悬浮液态玻璃导航胶囊（滑动透镜、主题切换、PWA 安装、移动端抽屉）
│   │   ├── LiquidGlass/        # 液态玻璃容器与 SVG 位移折射 Hook（含磨砂回退与无障碍监听）
│   │   ├── MarkdownEditor/     # 14 项快捷工具栏 + 编辑/分栏/预览三模式 Markdown 编辑器
│   │   ├── MarkdownRenderer/   # react-markdown + remark-gfm 富格式渲染器（含代码块复制与标题锚点）
│   │   ├── PageHero/           # 全站统一顶部题图区（tall / short / full）
│   │   ├── PostCard/           # 首页文章卡片（含搜索高亮与正文命中上下文片段）
│   │   └── PrivateRoute/       # 私有路由守卫与来源路径回跳封装
│   ├── context/
│   │   ├── AuthContext.jsx     # 用户认证、资料编辑与角色权限 Context
│   │   ├── BlogContext.jsx     # 文章 CRUD、点赞、浏览量与演示数据重置 Context
│   │   └── ThemeContext.jsx    # 亮/暗双主题与 meta theme-color 同步 Context
│   ├── pages/
│   │   ├── About/              # 个人中心与文章管理页（需登录）
│   │   ├── Archive/            # 按年/月归档时间线与 Recharts 数据看板页（需登录）
│   │   ├── Auth/               # 登录 / 注册认证页（公开）
│   │   ├── Home/               # 首页列表、全文搜索与多维筛选页（公开）
│   │   ├── NotFound/           # 404 液态透镜兜底页（公开）
│   │   ├── PostDetail/         # 文章详情、阅读进度条与悬浮目录页（公开）
│   │   └── WritePost/          # 文章发布 / 编辑复用页（需登录）
│   ├── utils/
│   │   ├── avatar.js           # 内置 6 款离线 SVG 矢量头像预设与安全首字母生成
│   │   ├── highlight.jsx       # 分词搜索高亮、Markdown 清洗、TOC 解析与跨端日期工具
│   │   └── storage.js          # localStorage 键名常量与容错 JSON 读写封装
│   ├── App.css                 # 双主题 CSS 变量、磨砂浮层、动效与响应式样式
│   ├── App.jsx                 # 根组件、Antd 双主题 ConfigProvider、路由表与切页回顶/动态标题
│   ├── index.css               # 全局基础重置样式
│   └── main.jsx                # 应用入口与 PWA Service Worker 注册
├── index.html
├── package.json
└── vite.config.js
```

---

## 七、本地运行与静态部署

```bash
# 1. 安装依赖（Node.js >= 20）
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 静态代码检查
npm run lint

# 4. 生产环境构建（输出至 dist/，同时生成 PWA Service Worker）
npm run build

# 5. 本地预览生产构建
npm run preview
```

### 静态托管说明

项目在 `vite.config.js` 中配置了 `base: './'` 并使用 `HashRouter`，构建产物 `dist/` 可直接托管于 **GitHub Pages**、Cloudflare Pages、Vercel 或任意 Nginx 静态目录，无需服务端伪静态重写即可保证任意路径刷新正常访问。

---

## 八、致谢

- 界面题图摄影：[Kenneth Thewissen / Unsplash](https://unsplash.com/)（Unsplash License）
- 研发与设计打磨过程中使用 Gemini（Antigravity）与 Claude 辅助协作。

