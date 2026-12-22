import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Card, Collapse, Empty, Select, Statistic, Timeline } from 'antd';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ArchiveItem from '../../components/ArchiveItem';
import { Lamp, Numerals } from '../../components/Brand';
import YearMap from '../../components/YearMap';
import { useBlog } from '../../context/BlogContext';
import { useTheme } from '../../context/ThemeContext';
import { parseDateTime } from '../../utils/highlight';
import { useOpenPost } from '../../utils/navigation';
import { beijingNow, shortName } from '../../utils/time';
import { CITY } from '../../utils/sun';
import './index.css';

/*
 * 分类色板：夜蓝、晚霞橙、湖绿、灯黄、霞粉、草绿，和 App.css 的 --c0…--c5 一致。
 * 颜色跟随分类本身（allCategories 中的位置），不随排名变化；第 7 类起并入「其他」。
 */
const CHART_COLORS_LIGHT = ['#33508F', '#E8662C', '#1A9B86', '#E39C00', '#D9588A', '#6C9A2E'];
const CHART_COLORS_DARK = ['#5F8BD8', '#D8733C', '#2A9D86', '#BD8D25', '#C75F8F', '#7BA03E'];
const OTHER = '其他';

// SVG 属性里不能用 CSS 变量，这里是两套令牌的实际值
const CHART_INK = {
  light: { ink: '#1D1D1F', surface: '#F5F5F7', tick: '#63636A', grid: '#DEDEE3', line: '#1D1D1F', neutral: '#8E8E96', cursor: 'rgba(0,0,0,0.045)' },
  dark: { ink: '#E8E6E3', surface: '#313131', tick: '#ADABA8', grid: '#434343', line: '#E8E6E3', neutral: '#8C8A87', cursor: 'rgba(255,255,255,0.05)' },
};

const UNITS = { count: '篇', likes: '个', value: '篇' };

// 自定义 Tooltip：磨砂玻璃面板，文字用正文颜色，色块标明系列
function ChartTooltip({ active, payload, label }) {
  const rows = (payload || []).filter((item) => item.value);
  if (!active || !payload?.length) return null;
  const title = label ?? payload[0]?.name;
  return (
    <div className="frost chart-tooltip">
      <div className="chart-tooltip-title">{title}</div>
      {!rows.length && <div className="chart-tooltip-row">没有更新</div>}
      {rows.map((item) => (
        <div key={item.name} className="chart-tooltip-row">
          <span className="chart-tooltip-swatch" style={{ background: item.payload?.fill || item.color }} />
          <span className="chart-tooltip-name">{label ? item.name : '数量'}</span>
          <span className="chart-tooltip-value">
            {Number(item.value).toLocaleString()} {UNITS[item.dataKey] || '次'}
          </span>
        </div>
      ))}
    </div>
  );
}

/** 横轴月份：第一格和换年的那一格下面写年份 */
function MonthTick({ x, y, payload, ticks, fill }) {
  const at = ticks.findIndex((row) => row.month === payload.value);
  if (at < 0) return null;
  const year = at === 0 || ticks[at - 1].y !== ticks[at].y ? ticks[at].y : null;
  return (
    <text x={x} y={y + 14} textAnchor="middle" fontSize={12} fill={fill}>
      {ticks[at].m} 月
      {year && (
        <tspan x={x} dy={15}>
          {year}
        </tspan>
      )}
    </text>
  );
}

function LegendRow({ items, column = false }) {
  return (
    <ul className={`chart-legend ${column ? 'is-column' : ''}`}>
      {items.map((item) => (
        <li key={item.name}>
          <span className={`chart-legend-swatch ${item.line ? 'is-line' : ''}`} style={{ background: item.color }} />
          {item.name}
          {item.value !== undefined && <span className="chart-legend-value num">{item.value}</span>}
        </li>
      ))}
    </ul>
  );
}

export default function Archive() {
  const { posts, allCategories, readPostIds } = useBlog();
  const location = useLocation();
  const openPost = useOpenPost();
  const { isDark } = useTheme();
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const palette = isDark ? CHART_COLORS_DARK : CHART_COLORS_LIGHT;
  const ink = CHART_INK[isDark ? 'dark' : 'light'];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const axisProps = {
    tick: { fill: ink.tick, fontSize: 12 },
    axisLine: { stroke: ink.grid },
    tickLine: false,
  };

  // 可筛选年份集合
  const availableYears = useMemo(() => {
    const years = new Set();
    posts.forEach((p) => {
      if (p.date && p.date.length >= 4) years.add(p.date.slice(0, 4));
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [posts]);

  // 过滤后用于归档列表的文章
  const filteredPosts = useMemo(() => {
    return [...posts]
      .filter((p) => {
        const yearMatch =
          selectedYear === 'ALL' || (p.date && p.date.startsWith(selectedYear));
        const catMatch =
          selectedCategory === 'ALL' || p.category === selectedCategory;
        return yearMatch && catMatch;
      })
      .sort((a, b) => parseDateTime(b.date) - parseDateTime(a.date));
  }, [posts, selectedYear, selectedCategory]);

  // 按 年 -> 月 嵌套分组
  const archiveGroups = useMemo(() => {
    const yearMap = new Map();
    filteredPosts.forEach((post) => {
      const year = post.date ? post.date.slice(0, 4) : '未知年份';
      const month = post.date ? post.date.slice(5, 7) : '00';
      if (!yearMap.has(year)) yearMap.set(year, new Map());
      const monthMap = yearMap.get(year);
      if (!monthMap.has(month)) monthMap.set(month, []);
      monthMap.get(month).push(post);
    });

    return Array.from(yearMap.entries()).map(([year, monthMap]) => {
      const months = Array.from(monthMap.entries())
        .sort((a, b) => Number(b[0]) - Number(a[0]))
        .map(([month, items]) => ({
          key: `${year}-${month}`,
          year,
          month,
          label: `${year} 年 ${Number(month)} 月`,
          items,
        }));
      const total = months.reduce((sum, m) => sum + m.items.length, 0);
      return { year, total, months };
    });
  }, [filteredPosts]);

  // 图表 1：每月阅读量按分类堆叠，叠加发文篇数。没有更新的月份也占一格，时间间隔才是真的
  const { monthlyStats, stackKeys } = useMemo(() => {
    const dated = posts.filter((p) => /^\d{4}-\d{2}/.test(p.date || ''));
    const indexOf = (p) => Number(p.date.slice(0, 4)) * 12 + Number(p.date.slice(5, 7)) - 1;
    const now = beijingNow();
    const last = Math.max(now.y * 12 + now.m - 1, ...dated.map(indexOf));
    const first = Math.max(Math.min(last, ...dated.map(indexOf)), last - 23);
    const rows = [];
    for (let k = first; k <= last; k += 1) {
      const y = Math.floor(k / 12);
      const m = (k % 12) + 1;
      rows.push({ month: `${y} 年 ${m} 月`, y, m, count: 0 });
    }
    const used = new Set();
    dated.forEach((p) => {
      const row = rows[indexOf(p) - first];
      if (!row) return;
      const at = allCategories.indexOf(p.category);
      const key = at >= 0 && at < 6 ? p.category : OTHER;
      used.add(key);
      row.count += 1;
      row[key] = (row[key] || 0) + (p.views || 0);
    });
    return { monthlyStats: rows, stackKeys: [...allCategories.slice(0, 6), OTHER].filter((c) => used.has(c)) };
  }, [posts, allCategories]);
  const activeMonths = new Set(posts.map((p) => p.date?.slice(0, 7)).filter(Boolean)).size;
  // 横轴：手机上隔几个月标一次，年份只在换年时写
  const tickStep = Math.ceil(monthlyStats.length / (window.innerWidth < 600 ? 6 : 14));
  const monthTicks = monthlyStats.filter((_, i) => i % tickStep === 0);
  const colorOf = (name) => (name === OTHER ? ink.neutral : palette[allCategories.indexOf(name)]);

  // 图表 2：文章分类占比统计
  const categoryStats = useMemo(() => {
    const map = new Map();
    posts.forEach((p) => {
      const cat = p.category || '未分类';
      map.set(cat, (map.get(cat) || 0) + 1);
    });
    // 按分类本身的固定顺序排列并取色；超过色板容量的并入「其他」
    const rows = [];
    let other = 0;
    allCategories.forEach((name, idx) => {
      const value = map.get(name) || 0;
      if (!value) return;
      if (idx < 6) rows.push({ name, value, fill: (isDark ? CHART_COLORS_DARK : CHART_COLORS_LIGHT)[idx] });
      else other += value;
    });
    map.forEach((value, name) => {
      if (!allCategories.includes(name)) other += value;
    });
    if (other) rows.push({ name: OTHER, value: other, fill: CHART_INK[isDark ? 'dark' : 'light'].neutral });
    return rows;
  }, [posts, allCategories, isDark]);

  // 图表 3：作者活跃度与热门标签统计
  const authorStats = useMemo(() => {
    const map = new Map();
    posts.forEach((p) => {
      const name = shortName(p.author) || '匿名';
      if (!map.has(name)) {
        map.set(name, { author: name, posts: 0, views: 0, likes: 0 });
      }
      const item = map.get(name);
      item.posts += 1;
      item.views += p.views || 0;
      item.likes += p.likes || 0;
    });
    return Array.from(map.values()).sort((a, b) => b.views - a.views);
  }, [posts]);

  const totalViews = useMemo(
    () => posts.reduce((sum, p) => sum + (p.views || 0), 0),
    [posts]
  );
  const totalLikes = useMemo(
    () => posts.reduce((sum, p) => sum + (p.likes || 0), 0),
    [posts]
  );

  const lampCount = posts.filter((p) => readPostIds.includes(String(p.id))).length;

  return (
    <>
      <YearMap posts={posts} readIds={readPostIds} freshId={location.state?.lit} onOpen={openPost} />

      <div className="wrap">
        <h1 className="page-title archive-title">归档</h1>
        <p className="archive-caption">
          上面这张图，横着是日期，竖着是一天的 24 小时，中间亮的是{CITY.name}的白天。每个圆点是一篇文章，停在它写完的那一刻。读完一篇，就点亮一盏灯
          {lampCount ? `，现在亮着 ${lampCount} 盏` : ''}。
        </p>

        {/* 四张统计卡片 */}
        <div className="archive-kpis">
          {[
            ['累计文章', posts.length, '篇'],
            ['有更新的月份', activeMonths, '个月'],
            ['总阅读', totalViews, '次'],
            ['总点赞', totalLikes, '个'],
          ].map(([title, value, unit]) => (
            <Card key={title} variant="borderless" className="archive-kpi">
              <Statistic title={title} value={value} suffix={unit} />
            </Card>
          ))}
        </div>

        <section className="panel">
          <h2>每个月写了什么，有多少人读</h2>
          <p>柱子是阅读次数，颜色是分类；圆点连成的线是发文篇数。</p>
          <LegendRow
            items={[
              ...stackKeys.map((name) => ({ name, color: colorOf(name) })),
              { name: '发文（篇，右轴）', color: ink.line, line: true },
            ]}
          />
          <ResponsiveContainer width="100%" height={270}>
            <ComposedChart data={monthlyStats} margin={{ top: 8, right: 0, left: 0, bottom: 14 }}>
              <CartesianGrid vertical={false} stroke={ink.grid} />
              <XAxis dataKey="month" {...axisProps} ticks={monthTicks.map((row) => row.month)} interval={0} tick={<MonthTick ticks={monthTicks} fill={ink.tick} />} />
              <YAxis yAxisId="views" {...axisProps} axisLine={false} width={40} />
              <YAxis yAxisId="count" orientation="right" allowDecimals={false} domain={[0, (max) => max + 1]} {...axisProps} axisLine={false} width={26} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: ink.cursor }} />
              {stackKeys.map((name) => (
                <Bar
                  key={name}
                  yAxisId="views"
                  stackId="views"
                  dataKey={name}
                  name={name}
                  fill={colorOf(name)}
                  stroke={ink.surface}
                  strokeWidth={2}
                  maxBarSize={34}
                  isAnimationActive={!calm}
                  animationDuration={600}
                />
              ))}
              <Line
                yAxisId="count"
                type="linear"
                dataKey="count"
                name="发文"
                stroke={ink.line}
                strokeWidth={1.5}
                dot={{ r: 3.5, fill: ink.surface, stroke: ink.line, strokeWidth: 1.5 }}
                activeDot={{ r: 5, fill: ink.line, stroke: ink.surface, strokeWidth: 2 }}
                isAnimationActive={!calm}
                animationDuration={600}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </section>

        <div className="archive-pair">
          <section className="panel">
            <h2>分类</h2>
            <div className="category-chart">
              <div className="category-chart-ring">
                <ResponsiveContainer width="100%" height={168}>
                  <PieChart>
                    <Pie
                      data={categoryStats}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={54}
                      outerRadius={78}
                      stroke={ink.surface}
                      strokeWidth={3}
                      startAngle={90}
                      endAngle={-270}
                      isAnimationActive={!calm}
                      animationDuration={600}
                    >
                      {categoryStats.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <span className="num" aria-hidden="true">
                  {posts.length} 篇
                </span>
              </div>
              <LegendRow column items={categoryStats.map((c) => ({ name: c.name, color: c.fill, value: c.value }))} />
            </div>
          </section>

          <section className="panel">
            <h2>作者</h2>
            <LegendRow
              items={[
                { name: '阅读（次）', color: palette[0] },
                { name: '点赞（个）', color: ink.neutral },
              ]}
            />
            <ResponsiveContainer width="100%" height={Math.max(150, authorStats.length * 74)}>
              <BarChart data={authorStats} layout="vertical" margin={{ top: 4, right: 52, left: 0, bottom: 0 }} barGap={4}>
                <CartesianGrid horizontal={false} stroke={ink.grid} />
                <XAxis type="number" {...axisProps} axisLine={false} />
                <YAxis type="category" dataKey="author" width={72} {...axisProps} tick={{ fill: ink.ink, fontSize: 13 }} axisLine={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: ink.cursor }} />
                {[
                  ['views', '阅读', palette[0]],
                  ['likes', '点赞', ink.neutral],
                ].map(([key, name, color]) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    name={name}
                    fill={color}
                    radius={[0, 4, 4, 0]}
                    barSize={13}
                    label={{ position: 'right', fill: ink.ink, fontSize: 13 }}
                    isAnimationActive={!calm}
                    animationDuration={600}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </section>
        </div>

        {/* 年 / 月时间线 */}
        <section className="archive-timeline">
          <div className="archive-timeline-head">
            <h2>
              按时间翻<span className="num">{filteredPosts.length} 篇</span>
            </h2>
            <div className="archive-filters">
              <Select
                value={selectedYear}
                onChange={setSelectedYear}
                aria-label="按年份筛选"
                options={[
                  { value: 'ALL', label: '全部年份' },
                  ...availableYears.map((y) => ({ value: y, label: `${y} 年` })),
                ]}
              />
              <Select
                value={selectedCategory}
                onChange={setSelectedCategory}
                aria-label="按分类筛选"
                options={[
                  { value: 'ALL', label: '全部分类' },
                  ...allCategories.map((c) => ({ value: c, label: c })),
                ]}
              />
            </div>
          </div>

          {archiveGroups.length > 0 ? (
            archiveGroups.map((group) => (
              <section key={group.year}>
                <h3 className="archive-year" aria-label={`${group.year} 年，${group.total} 篇`}>
                  <Numerals value={group.year} height={26} />
                  <span className="num">{group.total} 篇</span>
                </h3>
                <Collapse
                  ghost
                  expandIconPlacement="end"
                  className="archive-months"
                  defaultActiveKey={group.months.map((m) => m.key)}
                  items={group.months.map((m) => ({
                    key: m.key,
                    label: (
                      <span className="archive-month">
                        {Number(m.month)} 月<span className="num">{m.items.length} 篇</span>
                      </span>
                    ),
                    children: (
                      <Timeline
                        items={m.items.map((post) => ({
                          key: post.id,
                          icon: <Lamp on={readPostIds.includes(String(post.id))} />,
                          content: <ArchiveItem post={post} />,
                        }))}
                      />
                    ),
                  }))}
                />
              </section>
            ))
          ) : (
            <Empty className="archive-empty" image={null} description="这个筛选条件下没有文章" />
          )}
        </section>
      </div>
    </>
  );
}
