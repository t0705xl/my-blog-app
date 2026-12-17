import { useMemo, useState } from 'react';
import { Collapse, Empty, Segmented, Select, Statistic, Timeline } from 'antd';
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
import PageHero from '../../components/PageHero';
import { useBlog } from '../../context/BlogContext';
import { useTheme } from '../../context/ThemeContext';
import { parseDateTime } from '../../utils/highlight';
import './index.css';

/*
 * 分类色板（dataviz validate_palette.js 校验）：第一色取强调色，
 * 亮色以 #FFFFFF、暗色以 #18191C 为底，相邻色与环形首尾一对都通过 CVD / 常态视觉 / 亮度带检查。
 * 暗色第一色用强调橙的深一阶 #D47A36（界面强调色 #F0A066 超出暗色图表亮度带）。
 * 颜色跟随分类本身（allCategories 中的位置），不随排名变化；第 7 类起并入「其他」。
 */
const CHART_COLORS_LIGHT = ['#A34B17', '#2A6FB8', '#1F9E85', '#C99A12', '#D8607A', '#9A4FC0'];
const CHART_COLORS_DARK = ['#D47A36', '#4F8FDC', '#22A386', '#B8962A', '#E05F86', '#A07AE6'];

// SVG 属性里不能用 CSS 变量，这里是两套令牌的实际值
const CHART_INK = {
  light: { surface: '#FFFFFF', tick: '#6E6A63', grid: '#E9E7E2', line: '#57534D', neutral: '#A8A39A', cursor: 'rgba(28,27,25,0.05)' },
  dark: { surface: '#18191C', tick: '#8A867F', grid: '#2A2B2F', line: '#B4B0A9', neutral: '#6A665F', cursor: 'rgba(255,255,255,0.05)' },
};

const UNITS = { count: '篇', views: '次', likes: '个', value: '篇' };

// 自定义 Tooltip：磨砂玻璃面板，文字用正文颜色，色块标明系列
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const title = label ?? payload[0]?.name;
  return (
    <div className="frost-glass chart-tooltip">
      <div className="chart-tooltip-title">{title}</div>
      {payload.map((item) => (
        <div key={item.dataKey ?? item.name} className="chart-tooltip-row">
          <span className="chart-tooltip-swatch" style={{ background: item.payload?.fill || item.color }} />
          <span className="chart-tooltip-name">{payload.length > 1 ? item.name : '数量'}</span>
          <span className="chart-tooltip-value">
            {Number(item.value).toLocaleString()} {UNITS[item.dataKey] || ''}
          </span>
        </div>
      ))}
    </div>
  );
}

function LegendRow({ items }) {
  return (
    <ul className="chart-legend">
      {items.map((item) => (
        <li key={item.name}>
          <span className={`chart-legend-swatch ${item.line ? 'is-line' : ''}`} style={{ background: item.color }} />
          {item.name}
          {item.value !== undefined && <span className="chart-legend-value">{item.value}</span>}
        </li>
      ))}
    </ul>
  );
}

export default function Archive() {
  const { posts, allCategories } = useBlog();
  const { isDark } = useTheme();
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const palette = isDark ? CHART_COLORS_DARK : CHART_COLORS_LIGHT;
  const ink = CHART_INK[isDark ? 'dark' : 'light'];
  const accentMark = palette[0];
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

  // 图表 1：月度发文量与阅读活跃度趋势
  const monthlyStats = useMemo(() => {
    const map = new Map();
    posts.forEach((p) => {
      const ym = p.date ? p.date.slice(0, 7) : '未知';
      if (!map.has(ym)) {
        map.set(ym, { month: ym, count: 0, views: 0, likes: 0 });
      }
      const entry = map.get(ym);
      entry.count += 1;
      entry.views += p.views || 0;
      entry.likes += p.likes || 0;
    });
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [posts]);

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
    if (other) rows.push({ name: '其他', value: other, fill: CHART_INK[isDark ? 'dark' : 'light'].neutral });
    return rows;
  }, [posts, allCategories, isDark]);

  // 图表 3：作者活跃度与热门标签统计
  const authorStats = useMemo(() => {
    const map = new Map();
    posts.forEach((p) => {
      const name = p.author || '匿名';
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

  const earliest = useMemo(() => {
    const dated = posts.filter((p) => p.date).sort((a, b) => parseDateTime(a.date) - parseDateTime(b.date));
    if (!dated.length) return null;
    const [y, m] = dated[0].date.split('-').map(Number);
    return { y, m };
  }, [posts]);

  return (
    <>
      <PageHero size="short">
        <h1 className="page-hero-title on-photo">归档</h1>
        <p className="page-hero-sub on-photo">
          {earliest
            ? `一共写了 ${posts.length} 篇，最早的一篇在 ${earliest.y} 年 ${earliest.m} 月。`
            : '这里还一篇都没有。'}
        </p>
      </PageHero>

      <div className="page-sheet">
        <div className="page-container archive-page">
          {/* 四个数字 */}
          <div className="archive-kpis">
            <Statistic title="篇文章" value={posts.length} />
            <Statistic title="个月有更新" value={monthlyStats.length} />
            <Statistic title="次阅读" value={totalViews} />
            <Statistic title="个赞" value={totalLikes} />
          </div>

          <div className="archive-charts">
            <section className="archive-chart archive-chart--monthly">
              <h2 className="archive-chart-title">每月写了多少、读了多少</h2>
              <LegendRow
                items={[
                  { name: '发文（篇，左轴）', color: accentMark },
                  { name: '阅读（次，右轴）', color: ink.line, line: true },
                ]}
              />
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={monthlyStats} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={ink.grid} />
                  <XAxis dataKey="month" {...axisProps} />
                  <YAxis yAxisId="left" allowDecimals={false} {...axisProps} axisLine={false} />
                  <YAxis yAxisId="right" orientation="right" {...axisProps} axisLine={false} width={44} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: ink.cursor }} />
                  <Bar
                    yAxisId="left"
                    dataKey="count"
                    name="发文"
                    fill={accentMark}
                    radius={[4, 4, 0, 0]}
                    barSize={18}
                    animationDuration={600}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="views"
                    name="阅读"
                    stroke={ink.line}
                    strokeWidth={2}
                    dot={{ r: 4, fill: ink.surface, stroke: ink.line, strokeWidth: 2 }}
                    activeDot={{ r: 5, fill: ink.line, stroke: ink.surface, strokeWidth: 2 }}
                    animationDuration={600}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </section>

            <section className="archive-chart archive-chart--category">
              <h2 className="archive-chart-title">分类</h2>
              <div className="category-chart-body">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={categoryStats}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={96}
                      stroke={ink.surface}
                      strokeWidth={2}
                      startAngle={90}
                      endAngle={-270}
                      animationDuration={600}
                    >
                      {categoryStats.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <LegendRow items={categoryStats.map((c) => ({ name: c.name, color: c.fill, value: c.value }))} />
              </div>
            </section>

            <section className="archive-chart archive-chart--author">
              <h2 className="archive-chart-title">作者</h2>
              <LegendRow
                items={[
                  { name: '阅读（次）', color: accentMark },
                  { name: '点赞（个）', color: ink.neutral },
                ]}
              />
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={authorStats} margin={{ top: 8, right: 4, left: -16, bottom: 0 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke={ink.grid} />
                  <XAxis dataKey="author" {...axisProps} />
                  <YAxis {...axisProps} axisLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: ink.cursor }} />
                  <Bar
                    dataKey="views"
                    name="阅读"
                    fill={accentMark}
                    radius={[4, 4, 0, 0]}
                    barSize={26}
                    animationDuration={600}
                  />
                  <Bar
                    dataKey="likes"
                    name="点赞"
                    fill={ink.neutral}
                    radius={[4, 4, 0, 0]}
                    barSize={26}
                    animationDuration={600}
                  />
                </BarChart>
              </ResponsiveContainer>
            </section>
          </div>

          {/* 年 / 月时间线 */}
          <section className="archive-timeline">
            <div className="archive-timeline-head">
              <h2 className="archive-section-title">
                按时间翻<span className="archive-section-count">{filteredPosts.length} 篇</span>
              </h2>
              <div className="archive-filters">
                <Segmented
                  size="small"
                  value={selectedYear}
                  onChange={setSelectedYear}
                  options={[
                    { value: 'ALL', label: '全部年份' },
                    ...availableYears.map((y) => ({ value: y, label: `${y} 年` })),
                  ]}
                />
                <Select
                  size="small"
                  style={{ width: 140 }}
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
              <div className="archive-year-sections">
                {archiveGroups.map((group) => (
                  <section key={group.year} className="archive-year-block">
                    <div className="archive-year-heading">
                      <span className="archive-year-num">{group.year}</span>
                      <span className="archive-year-badge">{group.total} 篇</span>
                    </div>

                    <Collapse
                      ghost
                      defaultActiveKey={group.months.map((m) => m.key)}
                      items={group.months.map((m) => ({
                        key: m.key,
                        label: (
                          <span className="archive-month-label">
                            {Number(m.month)} 月<span className="archive-month-count">{m.items.length} 篇</span>
                          </span>
                        ),
                        children: (
                          <Timeline
                            className="archive-month-timeline"
                            items={m.items.map((post) => ({
                              color: 'var(--accent-primary)',
                              children: <ArchiveItem post={post} />,
                            }))}
                          />
                        ),
                      }))}
                    />
                  </section>
                ))}
              </div>
            ) : (
              <Empty description="这个筛选条件下没有文章" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            )}
          </section>
        </div>
      </div>
    </>
  );
}
