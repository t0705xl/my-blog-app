/**
 * 博客系统 Mock 数据定义
 * 包含：默认个人信息模板、预设演示账号（管理员与普通用户）、文章分类与标签、初始精选文章列表
 */

import { AVATAR_PRESETS, createLetterAvatar } from '../utils/avatar';

/**
 * 课程设计要求 3.1：默认用户信息模板
 * 保留所有标准字段，采用内置矢量头像确保离线/弱网环境也能稳定显示
 */
export const defaultAboutInfoTemplate = {
  name: '未设置昵称',
  avatar: AVATAR_PRESETS[0].url,
  intro: '这个人很神秘，什么也没留下。',
  details: '欢迎来到拾光博客！请登录后完善您的个人信息与技术履历。',
  email: '未设置邮箱',
  techStack: 'React 19, Ant Design 6, JavaScript (ES6+)',
  interests: '前端架构、交互设计、写作记录',
  github: 'https://github.com/t0705xl',
  linkedin: '#',
  personalHomepage: '#',
};

/**
 * 文章分类字典
 */
export const CATEGORIES = [
  '前端工程',
  'React 实战',
  '生活随笔',
  '算法与架构',
  '城市漫游',
  '工具效率',
];

/**
 * 常用推荐标签
 */
export const POPULAR_TAGS = [
  'React 19',
  'Ant Design',
  'JavaScript',
  'Vite',
  'CSS',
  '路由权限',
  '性能优化',
  '武汉',
  '美食',
  '攻略',
  '读书笔记',
  'PWA',
];

/**
 * 预设用户数据（演示角色权限控制：admin 管理员 vs user 普通用户）
 */
export const initialUsers = [
  {
    id: 'user-admin-001',
    username: 'admin',
    password: 'admin123',
    role: 'admin',
    createdAt: '2025-09-01 09:00:00',
    profile: {
      name: '林深（管理员）',
      avatar: createLetterAvatar('林', '#17203A', '#FFD65C'),
      intro: '前端工程师 / 拾光博客主理人，记录工程实践与技术思考。',
      details:
        '长期关注 React 生态、现代 Web 工程化与人机交互细节。作为站点管理员，负责内容维护、主题迭代以及社区文章审核管理。',
      email: 'admin@shiguang.blog',
      techStack: 'React 19, Vite, Ant Design 6, React Router 7, TypeScript, Node.js',
      interests: '技术写作、咖啡手冲、极简界面设计、开源协作',
      github: 'https://github.com/t0705xl',
      linkedin: 'https://linkedin.com',
      personalHomepage: 'https://t0705xl.github.io/my-blog-app/',
    },
  },
  {
    id: 'user-pigstar-002',
    username: 'pigStar',
    password: '123456',
    role: 'user',
    createdAt: '2025-10-15 14:20:00',
    profile: {
      name: 'pigStar',
      avatar: createLetterAvatar('P', '#D9582A'),
      intro: '热爱美食与代码的全栈学习者，用脚步丈量城市烟火气。',
      details:
        '一边写 React 组件，一边在江城老巷寻找最好吃的热干面。欢迎交流前端学习心得与城市打卡清单！',
      email: 'pigstar@example.com',
      techStack: 'React, JavaScript ES6+, Ant Design, Markdown',
      interests: '城市探店、胶片摄影、美食攻略、前端动效',
      github: 'https://github.com',
      linkedin: '#',
      personalHomepage: '#',
    },
  },
];

/**
 * 初始 Mock 文章数据（跨 2025–2026 多月份，便于展示归档时间线、分页搜索与图表统计）
 */
export const initialPosts = [
  {
    id: '1766735622630',
    title: '武汉美食打卡全攻略：在烟火气里吃透江湖味',
    author: 'pigStar',
    authorId: 'user-pigstar-002',
    date: '2025-12-26 15:53:42',
    category: '城市漫游',
    tags: ['武汉', '美食', '攻略'],
    views: 428,
    likes: 64,
    summary:
      '武汉的美食，从来都藏在市井烟火里。热干面的芝麻酱香飘满老巷，糊汤粉的鲜气裹着油条钻进鼻腔，小龙虾的麻辣在夏夜的排档里沸腾——这份超全武汉美食攻略，带你从清晨吃到深夜，吃透武汉的专属味道。',
    content: `## 清晨过早：碳水快乐的巅峰

在武汉，“**过早**”从来不是敷衍的一顿早餐，而是一整天最有仪式感的开场。走在粮道街、山海关路或水塔街，十步一摊，空气里全是芝麻酱与油炸面香。

### 必吃清单推荐

- **热干面**：讲究“碱水面弹牙、黑芝麻酱浓稠不腻”，一定要趁热拌匀，再加一勺萝卜丁和酸豆角。
- **三鲜豆皮**：金黄酥脆的蛋皮裹着糯米、香菇、鲜肉与冬笋丁，切块装盘香气扑鼻。
- **鲜鱼糊汤粉**：浓稠鲜香的鲫鱼汤底配现炸油条，泡进去吸满胡椒汤汁，一口回魂。
- **面窝与鸡冠饺**：刚出锅的外酥里嫩，拿在手里边走边吃最有江湖感。

> 小贴士：热门老店通常在 **7:30 ~ 9:00** 排队最长，错峰 9:30 左右前往体验会舒服很多。

![汉阳街边的早点摊，几个人在等餐](./photos/street.webp "汉阳街边的早点摊。照片：fllee，CC BY-SA 3.0")

## 午后与正餐：江湖菜与藕汤的温柔

逛完东湖绿道或黄鹤楼，中午一定要喝一碗**排骨藕汤**。粉糯拉丝的洪湖莲藕慢炖数小时，汤色微粉、清甜不腻。

| 推荐菜品 | 口味特点 | 推荐觅食片区 |
| --- | --- | --- |
| 排骨藕汤 | 粉糯清甜、滋补暖胃 | 汉口万松园、武昌司门口 |
| 麻辣小龙虾 / 油焖大虾 | 鲜辣入味、虾肉紧实 | 雪松路、潜江虾庄聚集区 |
| 糍粑鱼 | 外焦里嫩、酸甜微辣 | 黎黄陂路周边老馆子 |

## 深夜宵夜：江城不眠的烟火

夜幕降临，江风吹散白天的燥热，烧烤、蟹脚面与冰镇绿豆汤才是武汉夜晚的主角。找一家老居民楼下的大排档，点上一份**蒜蓉大虾 + 烤凤爪 + 桂花糊米酒**，在喧闹的谈笑声里，你就能读懂这座城市的豪爽与鲜活。`,
  },
  {
    id: '1776120001001',
    title: 'React 19 与 Ant Design 6 实战：打造高可维护的前端博客架构',
    author: '林深（管理员）',
    authorId: 'user-admin-001',
    date: '2026-12-10 20:15:00',
    category: 'React 实战',
    tags: ['React 19', 'Ant Design', 'Vite'],
    views: 512,
    likes: 89,
    summary:
      '从 Vite 工程初始化到 Context API 分层、React Router 7 私有路由守卫，再到 Ant Design 6 双主题定制，系统梳理纯前端应用如何保持清晰架构与良好扩展性。',
    content: `## 为什么选择 Vite + React 19 + Ant Design 6？

在现代前端工程中，**开发反馈速度**与**组件生态稳定性**决定了课程设计与中小型项目的迭代效率。

1. **Vite 极速冷启动**：基于原生 ESM 的按需编译，保存即热更新，远胜传统打包器。
2. **React 19 函数组件与 Hooks**：代码更简洁，配合 \`Context API\` 即可清晰管理认证态、主题与文章状态。
3. **Ant Design 6 设计体系**：内置 \`theme.darkAlgorithm\` 与 CSS Token 体系，一行配置即可完成明暗主题切换。

## 状态管理分层设计

在没有后端服务的 Mock 版本博客中，推荐将全局状态拆分为三个职责单一的 Context：

\`\`\`jsx
// 三层 Context 组合示例
<ThemeProvider>
  <AuthProvider>
    <BlogProvider>
      <RouterProvider />
    </BlogProvider>
  </AuthProvider>
</ThemeProvider>
\`\`\`

### 各层职责对照

| Context | 核心状态 | 持久化 Key |
| --- | --- | --- |
| \`ThemeContext\` | \`mode\` (light / dark) | \`shiguang_blog_theme_v1\` |
| \`AuthContext\` | \`currentUser\` / \`users\` | \`shiguang_blog_current_user_v1\` |
| \`BlogContext\` | \`posts\` / \`likedIds\` | \`shiguang_blog_posts_v1\` |

> 将数据操作封装在 Context Hook 中，组件只需关注渲染和交互，后续切换真实后端 API 时几乎无需改动页面代码。`,
  },
  {
    id: '1775256002002',
    title: 'React Router 7 路由守卫详解：登录拦截与原页面无感回跳',
    author: '林深（管理员）',
    authorId: 'user-admin-001',
    date: '2026-11-28 11:30:22',
    category: 'React 实战',
    tags: ['React 19', '路由权限', 'JavaScript'],
    views: 376,
    likes: 53,
    summary:
      '用户未登录点击写文章或归档页时，如何平滑拦截至登录页并在登录成功后自动跳回原目标路由？本文拆解 PrivateRoute、useLocation 与 Navigate 的最佳实践。',
    content: `## 路由守卫的核心诉求

权限控制不只是“挡住未登录用户”，更重要的是**不破坏用户的操作上下文**。设想一下：用户想访问 \`/archive\` 查看归档统计，被拦截到 \`/auth\`，如果登录后只跳回首页 \`/\`，用户还得重新点击一次归档。

## PrivateRoute 实现思路

通过 \`useLocation()\` 捕获当前路径，并将其通过 \`<Navigate />\` 的 \`state\` 传递给登录页：

\`\`\`jsx
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/auth"
        replace
        state={{ from: location }}
      />
    );
  }

  return children;
}
\`\`\`

## 登录成功后的精准回跳

在 \`Auth\` 页面中读取 \`location.state?.from\`：

\`\`\`jsx
const from = location.state?.from?.pathname || '/';
navigate(from, { replace: true });
\`\`\`

### 角色级权限扩展

在路由拦截之上，还可以叠加**资源归属校验**：
- **管理员（admin）**：可编辑和删除站点内所有文章；
- **普通用户（user）**：只能编辑和删除自己创作的文章，越权访问他人编辑链接时自动拦截并提示。`,
  },
  {
    id: '1773960003003',
    title: '用 Ant Design ConfigProvider 与 CSS 变量实现丝滑暗色主题',
    author: '林深（管理员）',
    authorId: 'user-admin-001',
    date: '2026-11-12 19:05:10',
    category: '前端工程',
    tags: ['Ant Design', 'CSS', '性能优化'],
    views: 298,
    likes: 47,
    summary:
      '单纯开启组件库暗色算法往往会导致自定义样式割裂。本文介绍如何将 Ant Design Design Token 与原生 CSS Custom Properties 统一联动，打造舒适耐看的夜间阅读体验。',
    content: `## 暗色模式不是简单的“黑白反转”

优秀的深色主题需要控制对比度与层级感：
- 页面底色选用低饱和深石板色（如 \`#0B1120\`），避免纯黑 \`#000000\` 带来的眩光；
- 卡片容器通过略微抬升的明度（如 \`#111827\`）和 \`1px\` 半透明边框建立空间层次；
- 主题强调色在暗色下适当提高明度（例如从 \`#0F766E\` 提升至 \`#2DD4BF\`），保证可读性。

## 双轨联动实现方案

1. 在根节点通过 \`document.documentElement.setAttribute('data-theme', mode)\` 同步 CSS 变量；
2. 在 \`ConfigProvider\` 中动态注入 \`theme.darkAlgorithm\` 或 \`theme.defaultAlgorithm\`；
3. 持久化写入 \`localStorage\`，刷新页面依然保持用户偏好。

\`\`\`css
:root[data-theme="dark"] {
  --bg-page: #0b1120;
  --bg-surface: #111827;
  --text-primary: #f1f5f9;
  --border-subtle: rgba(148, 163, 184, 0.16);
}
\`\`\`

> 顺滑的色彩过渡加上柔和的排版间距，能让长时间阅读技术博客成为一种享受。`,
  },
  {
    id: '1772145604004',
    title: '前端全文搜索体验优化：分词匹配、关键词高亮与摘要截取',
    author: 'pigStar',
    authorId: 'user-pigstar-002',
    date: '2026-10-22 16:40:00',
    category: '算法与架构',
    tags: ['JavaScript', '性能优化', 'React 19'],
    views: 342,
    likes: 41,
    summary:
      '当博客文章越来越多，简单的标题 includes 过滤远远不够。本文拆解纯前端环境下如何实现多关键词全文检索、正文上下文片段提取与高亮渲染。',
    content: `## 基础搜索的局限性

很多初级项目只在 \`post.title\` 上做简单的字符串匹配，遇到以下场景就会失效：
- 用户记不清标题，只记得正文里提到过某个 API 名称；
- 用户同时输入多个关键词（如 \`React 路由\`）；
- 搜索命中了正文，但在列表中看不出为什么这篇文章被匹配出来。

## 优化策略清单

- [x] 支持空格分隔的**多关键词联合检索**
- [x] 同时检索**标题、摘要、Markdown 清洗后正文、作者、分类与标签**
- [x] 在卡片标题与摘要中用 \`<mark>\` **实时高亮命中词**
- [x] 当仅命中正文时，动态截取关键词前后文片段展示
- [x] 记录最近搜索历史并提供一键清除与热门词直达

\`\`\`js
const keywords = query.trim().toLowerCase().split(/\\s+/);
const matched = keywords.every((kw) => searchableText.includes(kw));
\`\`\`

通过 \`useMemo\` 缓存过滤和排序结果，即使客户端有数百篇文章也能保持毫秒级响应。`,
  },
  {
    id: '1770417605005',
    title: '深入理解 PWA：让个人博客支持离线访问与桌面级安装体验',
    author: '林深（管理员）',
    authorId: 'user-admin-001',
    date: '2026-10-03 10:12:45',
    category: '前端工程',
    tags: ['PWA', 'Vite', '性能优化'],
    views: 265,
    likes: 38,
    summary:
      '借助 vite-plugin-pwa 与 Workbox 预缓存策略，几行配置即可为静态部署的 React 博客赋予离线可读、秒级冷启动以及“添加到主屏幕”的能力。',
    content: `## 什么是 PWA（Progressive Web App）？

PWA 让网页在保留跨平台 URL 分享优势的同时，拥有接近原生应用的离线可靠性与桌面启动体验。

### 核心三要素

1. **Web App Manifest**：定义应用名称、图标、主题色与独立窗口展示模式（\`display: standalone\`）。
2. **Service Worker**：在浏览器后台拦截请求并管理静态资源缓存。
3. **HTTPS 安全上下文**：除 \`localhost\` 外，生产环境需要 HTTPS（如 GitHub Pages 原生提供 HTTPS）。

## Vite 集成要点

使用 \`vite-plugin-pwa\` 自动生成 \`manifest.webmanifest\` 和 \`sw.js\`，并配合 \`registerType: 'autoUpdate'\` 确保更新版本后客户端能够及时刷新，避免旧缓存长期滞留。

> 当网络突然断开时，已访问过的博客文章和本地数据依然可以流畅浏览，这就是渐进式增强的魅力。`,
  },
  {
    id: '1768862406006',
    title: 'Markdown 写作规范与高效排版指南：让技术文章更易读',
    author: 'pigStar',
    authorId: 'user-pigstar-002',
    date: '2026-09-18 21:08:30',
    category: '工具效率',
    tags: ['读书笔记', 'CSS', 'Ant Design'],
    views: 219,
    likes: 29,
    summary:
      '好内容离不开好排版。从层级标题、表格对比、代码块标注到引用提示块，总结一套适合技术博客的 Markdown 写作约定。',
    content: `## 好的排版是写给读者的善意

同样一段技术总结，堆成密密麻麻的一大段纯文本，和用清晰的层级、列表与代码块组织起来，读者的理解速度可能相差三倍以上。

### 推荐排版习惯

1. **层级清晰**：文章内从 \`##\`（二级标题）开始组织章节，避免与页面主标题冲突。
2. **善用表格做对比**：方案选型、参数清单用 GFM 表格展示一目了然。
3. **代码标注语言**：在三个反引号后写明语言（如 \`jsx\`、\`css\`、\`bash\`），便于阅读与扩展高亮。
4. **控制段落长度**：每段尽量不超过 4 行，关键结论用**加粗**或引用块突出。

> 写作不仅是为了输出，更是倒逼自己把模糊的知识点彻底理顺的过程。`,
  },
  {
    id: '1765584007007',
    title: '秋季读书札记：从《代码整洁之道》看前端组件拆分的边界',
    author: '林深（管理员）',
    authorId: 'user-admin-001',
    date: '2026-08-14 14:25:00',
    category: '生活随笔',
    tags: ['读书笔记', 'React 19', 'JavaScript'],
    views: 194,
    likes: 33,
    summary:
      '组件不是拆得越碎越好，也不是堆在一个文件里越省事。结合日常 React 开发经验，聊聊单一职责、Props 简洁度与目录组织的平衡艺术。',
    content: `## 何时该拆分一个组件？

在写 React 页面时，最容易陷入两个极端：
- **过度巨石组件**：一个 \`Home.jsx\` 写满 800 行，搜索栏、卡片、分页、弹窗全混在一起；
- **过度碎片化**：把只有 5 行代码的静态标题也单独拆一个文件夹，来回跳转看得眼花缭乱。

### 三条实用判断准则

- **复用性**：像 \`PostCard\`、\`ArchiveItem\`、\`Header\` 这样会重复出现或在多页共享的单元，独立沉淀到 \`components/\`。
- **复杂度隔离**：像 \`MarkdownEditor\` 这样自带工具栏逻辑、光标选区操作和预览状态的功能块，单独封装能极大净化业务页面。
- **语义自解释**：读一个页面文件的 JSX，如果 10 秒内就能看懂整个页面的骨架，说明拆分粒度恰到好处。`,
  },
  {
    id: '1762905608008',
    title: 'CSS 现代布局与微动效：用极少代码提升界面精致感',
    author: 'pigStar',
    authorId: 'user-pigstar-002',
    date: '2026-07-09 18:45:12',
    category: '前端工程',
    tags: ['CSS', 'Ant Design', '性能优化'],
    views: 241,
    likes: 36,
    summary:
      '微动效的价值在于提供清晰的空间反馈而非炫技。本文分享路由淡入过渡、卡片悬停微抬升以及响应 prefers-reduced-motion 的克制动效实践。',
    content: `## 克制的动效更显高级

在界面设计中，动画应该像物理世界的自然反馈：**快入慢出、位移克制、时长控制在 180ms ~ 360ms 之间**。

### 几个高频实用动效

- **页面入场淡入上滑**：配合 \`cubic-bezier(0.22, 1, 0.36, 1)\`，切换路由时减少生硬闪烁。
- **卡片悬停反馈**：\`translateY(-3px)\` 搭配轻柔边框高亮，明确告知用户可点击。
- **阅读进度条**：在文章详情页顶部用细线反馈当前阅读进度，不打扰正文又很有掌控感。

\`\`\`css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
\`\`\`

永远记得尊重系统级的“减少动态效果”无障碍偏好。`,
  },
  {
    id: '1759708809009',
    title: '从零部署静态前端项目：GitHub Pages 与 Nginx 避坑记录',
    author: '林深（管理员）',
    authorId: 'user-admin-001',
    date: '2025-11-19 22:10:00',
    category: '工具效率',
    tags: ['Vite', '路由权限', 'PWA'],
    views: 318,
    likes: 51,
    summary:
      '本地开发运行正常，一打包上线就白屏或刷新 404？这篇部署备忘录详细总结了相对路径 base 配置、单页应用路由刷新与打包体积优化的常见坑点。',
    content: `## 前端上线最常见的三个坑

1. **资源路径 404**：默认 \`base: '/'\` 部署到子路径（例如 \`/my-blog-app/\`）会导致 JS/CSS 加载失败，配置 \`base: './'\` 或对应仓库前缀即可解决。
2. **刷新页面报 404**：SPA 使用 History 路由时，Nginx 需要补充 \`try_files $uri $uri/ /index.html;\`；如果是纯静态托管或通用部署环境，使用 \`HashRouter\` 可以实现零服务端配置的绝对稳定。
3. **忘记排除 node_modules**：提交源码压缩包时，务必剔除 \`node_modules\`，否则体积动辄数百 MB。

### 打包前自检清单

- [x] \`npm run build\` 零报错通过
- [x] \`npm run preview\` 本地预览全流程正常
- [x] 移动端与桌面端布局无溢出
- [x] README 补齐运行步骤与线上访问地址`,
  },
];
