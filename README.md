# 拾光博客 · ShiGuang Notes

基于 **React 19 + Ant Design 6 + React Router 7 + Vite 8** 构建的纯前端个人博客应用。所有业务数据与状态均通过本地 Mock 数据源与 `localStorage` 在客户端闭环持久化，开箱即用，支持离线访问、Markdown 分栏实时创作、交互式归档统计、全文检索高亮、亮暗双主题切换与基于角色的路由权限控制。

- **在线体验**：https://t0705xl.github.io/my-blog-app/
- **源码仓库**：https://github.com/t0705xl/my-blog-app

---

## 一、界面设计：「光」

站名叫拾光，界面就从光出发。

- **字标**：「光」字画成一个头顶着灯的人，深色主题下灯会亮。数字和字标用同一套笔画（`src/components/Brand`）。
- **吊灯**：每一页顶上都挂着一盏灯。拉一下绳（或点一下灯、按回车）换明暗，光从灯泡散开；夜里提着灯走，字和封面按灯的位置投出影子，松手后荡回去；白天它是一颗玻璃球，能当放大镜，影子落在哪边由武汉此刻的太阳决定；文章读到底，灯上落下一滴光，点亮文末那盏。悬线与拉绳是固定步长的物理模拟；影子的做法是把页面量成一张高度图，再由 WebGL2 着色器逐像素朝灯的方向查有没有遮挡（`src/components/HangingLamp`）。
- **首页封面轮播**：阅读量最高的四篇文章自动轮播、首尾相接，由弹簧驱动，滑到一半也能抓住或换方向；支持拖动、触控板横滑、方向键与暂停，滚出屏幕或切到后台时停住（`src/components/HeroCarousel`）。
- **天光带与全年天光图**：按武汉的经纬度计算日出日落（`src/utils/sun.js`）。首页的灯停在当前时刻，文章页的灯停在写完的时刻；归档页把全年文章放进一张日照图，读到文末的文章会亮起来。
- **今天的天空**：站在武汉的湖边朝南看。天色由 WebGL2 着色器沿视线逐段积分空气分子、尘埃和臭氧的散射与吸收得出（Hillaire 2020 的方法），太阳、月相、四颗行星和 1151 颗恒星都在那一刻的真实位置；可拖动时刻，也可从日出前放到半夜。归档页能打开，登录页用它做背景（`src/components/AtmosphericSky`）。
- **光之年轮**：把全年天光图卷成一个环，绕大圈是一年，绕管子是一天，每盏灯是一篇文章；没有使用三维库（`src/components/YearRing`）。
- 天空和年轮按需加载，滚出屏幕即停止绘制，画得慢时自动降低清晰度；吊灯停稳后一帧也不画。浏览器不支持 WebGL2 时，天空退回静态底色，年轮不显示，吊灯照常能拉能提，只是没有影子。
- **液态玻璃**：导航、翻页器、阅读条、标签栏、编辑器工具栏都是玻璃，封面、照片和正文从底下经过时看得见，并在边缘被折弯。Chromium 内核用 SVG `feDisplacementMap` 做折射，滤镜末尾再接一条明暗曲线：配白字的玻璃只收住底下太亮的像素，配黑字的只提起太暗的像素，其余原样透过，所以压在什么上面字都读得清，也不会糊成一块。白字还是黑字按底下的明暗自动选；夜里吊灯照到的那一段边会亮。其他浏览器回退为 `backdrop-filter` 磨砂；系统开启「减少透明度」时换成实底。
- **双主题**：浅色白底，深色石墨灰，每张封面另配一套夜间颜色；文字与控件通过 WCAG AA（≥ 4.5:1）对比度校验；不依赖外部字体或图床。

---

## 二、核心功能

### 阅读与内容检索
- **首页文章流**：基于 Ant Design `Card` 与 `Pagination` 实现分页阅读，侧边栏提供热门阅读榜、多选标签云与分类聚合。
- **全文检索与高亮**：支持空格多词组合搜索（覆盖标题、摘要、清洗后的 Markdown 正文、作者、分类与标签），自动高亮命中关键词、截取干净的正文上下文片段，并支持分类/多标签交叉筛选、多维排序与本地搜索历史；从文章返回时恢复搜索条件与滚动位置。
- **拼音搜索与命令面板**：输入 `wuhan` 或首字母 `wh` 就能找到并高亮「武汉」；`Ctrl+K` / `⌘K` 打开命令面板，搜文章、跳页面、切主题，也可一键开关 Web Audio 机械微声效（默认静音，0 KB 外部音频）。拼音库在第一次输入字母时才下载。
- **文章详情页**：完整渲染 GFM 富格式 Markdown（表格、任务列表、引用及带行号、一键复制的零依赖莫兰迪双主题语法高亮代码块），集成顶部阅读进度细线与底部玻璃阅读条、随滚动联动的右侧目录（TOC）、浏览量统计、点赞、复制链接与相邻文章；划选正文文字可浮现玻璃工具条收藏书摘或由 2x 离屏 Canvas 实时生成带武汉当日天光的书摘 PNG 卡片；读到文末时吊灯落下一滴光点亮文末灯并记入归档图。点击分类面包屑或标签可直达首页对应筛选视图。

### 创作与个人空间
- **分栏实时 Markdown 编辑器**：内置 14 项快捷格式工具按钮（吸顶液态玻璃工具栏）与示例模板一键插入，支持「编辑 / 分栏 / 预览」三模式切换、全屏沉浸「禅模式」、本地图片拖拽自动压缩插入、实时字数与阅读时长估算、从正文一键提取摘要及自动保存（新文章存草稿，编辑旧文章时没保存的修改也会留存）。
- **文章发布、编辑与删除**：支持选择文章分类与多标签（回车即建自定义标签），修改后实时同步更新全站列表、归档统计与个人中心。
- **个人中心（我的）**：支持查看与编辑完整个人资料（含 6 款离线矢量 SVG 头像预设与自定义 URL 预览，修改昵称自动同步名下文章署名）、管理「我的摘录」书摘收藏与名下/全站文章，并支持一键重置演示数据。

### 归档与数据看板
- **多维交互图表**：基于 Recharts 3 构建「每月阅读与发文组合图」「文章分类环形图」「作者阅读与点赞柱状图」，完整适配亮/暗双主题坐标轴、磨砂 Tooltip 与键盘焦点轮廓。
- **按年 / 月时间线归档**：按年份与月份严格降序折叠展示，支持年份与分类联动筛选及文章快捷编辑、删除。

### 认证与权限控制
- **账号登录与注册**：基于 Ant Design `Form` 实现完整前端校验（用户名长度、邮箱格式、密码实时强度进度条、两次密码一致性校验），登录状态通过 Context API 与 `localStorage` 持久化。
- **私有路由守卫（`PrivateRoute`）**：受保护页面（`/write`、`/edit/:id`、`/archive`、`/about`）在未登录访问时自动拦截至 `/auth` 并提示来源页面，登录或注册成功后自动回跳原目标路由。
- **角色访问控制（RBAC）**：区分管理员（`admin`）与普通作者（`user`），编辑路由与管理操作严格校验资源归属，普通用户越权编辑他人文章时返回 403 权限拦截页。

---

## 三、体验与工程特性

- **多端响应式适配**：桌面端采用双栏及左右分栏布局，平板与手机端（390px 视口实测零横向溢出）自动切换单栏排版，通栏封面与列表缩略图按原生画幅比例适配顶栏安全区（避免窄屏裁切失真），并提供底部玻璃标签栏与侧滑抽屉菜单（`Drawer`）。
- **亮 / 暗双主题切换**：联动 Ant Design 6 `theme.darkAlgorithm`、全局 CSS 变量及 `<meta name="theme-color">`，一键切换并本地持久化。
- **微动效与无障碍支持**：吊灯可用键盘操作（方向键提着走，`Esc` 放手），系统开启「减少动态效果」时不晃；封面轮播、点开文章时封面展开成页头（View Transitions）、可拖动的导航选中块、卡片交错入场与阅读进度条；全面适配 `prefers-reduced-motion`、`prefers-reduced-transparency` 与键盘 `:focus-visible` 焦点轮廓。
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
| 三维、天空与光影 | 原生 WebGL2（GLSL ES 3.0），未使用三维库 |
| 离屏排版与微声效 | 原生 Canvas 2D（2x 书摘卡）、Web Audio API（零音频文件合成）与零依赖语法高亮 |
| 拼音匹配 | `pinyin-pro`（动态加载） |
| 构建与离线化 | Vite 8 + `vite-plugin-pwa`（Workbox） |
| 代码规范与持久化 | Oxlint + `localStorage` |

---

## 六、项目目录结构

```text
my-blog-app/
├── public/                     # 图标与 PWA 资源、文章照片（photos/*.webp）
├── src/
│   ├── api/
│   │   └── mockData.js         # 初始演示账号、个人资料模板、分类标签与 Mock 文章数据
│   ├── components/
│   │   ├── ArchiveItem/        # 归档时间线单条文章组件
│   │   ├── AtmosphericSky/     # 今天的天空：大气散射、湖面、日月星辰
│   │   ├── Brand/              # 字标、数字与灯的图形
│   │   ├── BreakText/          # 中文标题按词断行
│   │   ├── CommandPalette/     # Ctrl+K 命令面板
│   │   ├── Cover/              # 文章封面：插画、照片，新文章按写作时刻自动画一张
│   │   ├── Footer/             # 页脚组件（含在线/离线状态指示与仓库入口）
│   │   ├── HangingLamp/        # 吊灯：物理、页面高度图与实时光影
│   │   ├── Header/             # 液态玻璃导航（选中块、主题切换、PWA 安装、手机标签栏与抽屉）
│   │   ├── HeroCarousel/       # 首页封面轮播
│   │   ├── LiquidGlass/        # 液态玻璃容器、SVG 折射与随底色换深浅（含磨砂回退）
│   │   ├── MarkdownEditor/     # 14 项快捷工具栏 + 编辑/分栏/预览/禅模式 + 本地拖图压缩编辑器
│   │   ├── MarkdownRenderer/   # react-markdown + remark-gfm 渲染器（莫兰迪语法高亮、一键复制与锚点）
│   │   ├── PostCard/           # 首页文章卡片（含搜索高亮与正文命中上下文片段）
│   │   ├── PrivateRoute/       # 私有路由守卫与来源路径回跳封装
│   │   ├── SelectionPopover/   # 文章页划词浮条（收藏书摘、2x Canvas 书摘卡生成与复制引用）
│   │   ├── SkyBand/            # 一天的天光带
│   │   ├── YearMap/            # 归档页的全年天光图
│   │   └── YearRing/           # 三维光之年轮
│   ├── context/
│   │   ├── AuthContext.jsx     # 用户认证、资料编辑与角色权限 Context
│   │   ├── BlogContext.jsx     # 文章 CRUD、点赞、浏览量、已读记录、书摘收藏与演示数据重置 Context
│   │   └── ThemeContext.jsx    # 亮/暗双主题与 meta theme-color 同步 Context
│   ├── pages/
│   │   ├── About/              # 个人中心、我的摘录与文章管理页（需登录）
│   │   ├── Archive/            # 按年/月归档时间线与 Recharts 数据看板页（需登录）
│   │   ├── Auth/               # 登录 / 注册认证页（公开）
│   │   ├── Home/               # 首页列表、全文搜索、多维筛选与光之年轮收尾（YearClosing.jsx）（公开）
│   │   ├── NotFound/           # 404 兜底页，可拖动的液态透镜（公开）
│   │   ├── PostDetail/         # 文章详情、阅读进度条、划词书摘与悬浮目录页（公开）
│   │   └── WritePost/          # 文章发布 / 编辑复用页（需登录）
│   ├── utils/
│   │   ├── avatar.js           # 内置 6 款离线 SVG 矢量头像预设与安全首字母生成
│   │   ├── highlight.jsx       # 分词搜索高亮、Markdown 清洗、TOC 解析与跨端日期工具
│   │   ├── lineBreak.js        # 中文标题断行规则
│   │   ├── lampSource.js       # 别处要用吊灯时从这里问：灯在哪里、落一滴光
│   │   ├── navigation.js       # 返回上一页与封面展开换页
│   │   ├── pinyin.js           # 拼音关键词换成文章里的汉字
│   │   ├── quoteCard.js        # 离屏 2x Canvas 书摘卡排版与 PNG 导出引擎
│   │   ├── sky.js              # 月亮、行星、恒星的方向与月相
│   │   ├── sound.js            # Web Audio API 机械微声效实时合成（默认静音）
│   │   ├── storage.js          # localStorage 键名常量与容错 JSON 读写封装
│   │   ├── sun.js / time.js    # 日出日落计算与北京时间工具
│   │   ├── syntaxHighlight.js  # 零依赖轻量词法高亮器（JS/JSX/TS/CSS/HTML/JSON/Bash）
│   │   └── webgl.js            # WebGL2 上下文探测与回退工具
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

- 文章照片：热干面 © ZhengZhou（CC BY-SA 4.0，有裁切），汉阳早点摊 © fllee（CC BY-SA 3.0），均来自 Wikimedia Commons
- 恒星数据：耶鲁亮星表第 5 版（Hoffleit & Warren, 1991），JSON 整理来自 brettonw/YaleBrightStarCatalog（MIT）；行星轨道根数来自 JPL
- 大气散射方法：Sébastien Hillaire, *A Scalable and Production Ready Sky and Atmosphere Rendering Technique*, 2020
- 研发与设计打磨过程中使用 Gemini（Antigravity）与 Claude 辅助协作。

