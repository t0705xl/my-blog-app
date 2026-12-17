import { useMemo, useState } from 'react';
import {
  Card,
  Col,
  Collapse,
  Empty,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import {
  BarChartOutlined,
  CalendarOutlined,
  EyeOutlined,
  FileTextOutlined,
  HeartOutlined,
  PieChartOutlined,
  RiseOutlined,
} from '@ant-design/icons';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import ArchiveItem from '../../components/ArchiveItem';
import { useBlog } from '../../context/BlogContext';
import { useTheme } from '../../context/ThemeContext';
import { parseDateTime } from '../../utils/highlight';
import './index.css';
import PageHero from '../../components/PageHero';

const { Title, Text } = Typography;

const CHART_COLORS = [
  '#0F6B63',
  '#D97706',
  '#C2593F',
  '#3B82F6',
  '#7C3AED',
  '#059669',
];

export default function Archive() {
  const { posts, allCategories } = useBlog();
  const { isDark } = useTheme();
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1e293b' : '#ffffff',
    border: `1px solid ${isDark ? 'rgba(148,163,184,0.22)' : '#e2e8f0'}`,
    borderRadius: 10,
    color: isDark ? '#f8fafc' : '#0f172a',
    fontSize: 13,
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
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [posts]);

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

  return (
    <>
      <PageHero size="short"><h1 className="page-hero-title on-photo">归档</h1></PageHero>
      <div className="page-sheet">
    <div className="page-container archive-page">
      <div className="archive-header">
        <div>
          <Title level={2} style={{ margin: '0 0 6px' }}>
            文章归档与数据看板
          </Title>
          <Text type="secondary">
            按时间线回溯全站创作脉络，通过交互式图表洞察月度产出、分类分布与作者活跃度。
          </Text>
        </div>
      </div>

      {/* 顶部核心统计卡片 */}
      <Row gutter={[16, 16]} className="archive-stat-row">
        <Col xs={12} md={6}>
          <Card className="archive-kpi-card" variant="borderless">
            <Statistic
              title="累计归档文章"
              value={posts.length}
              suffix="篇"
              prefix={<FileTextOutlined style={{ color: '#0D9488' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="archive-kpi-card" variant="borderless">
            <Statistic
              title="活跃创作月份"
              value={monthlyStats.length}
              suffix="个月"
              prefix={<CalendarOutlined style={{ color: '#3B82F6' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="archive-kpi-card" variant="borderless">
            <Statistic
              title="总计文章阅读"
              value={totalViews}
              prefix={<EyeOutlined style={{ color: '#F59E0B' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card className="archive-kpi-card" variant="borderless">
            <Statistic
              title="累计收获点赞"
              value={totalLikes}
              prefix={<HeartOutlined style={{ color: '#EC4899' }} />}
            />
          </Card>
        </Col>
      </Row>

      {/* Recharts 图表统计区域 */}
      <Row gutter={[20, 20]} className="archive-charts-row">
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space size={8}>
                <RiseOutlined style={{ color: 'var(--accent-primary)' }} />
                <span>月度发文趋势与阅读活跃度</span>
              </Space>
            }
            className="archive-chart-card"
            variant="borderless"
          >
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart
                  data={monthlyStats}
                  margin={{ top: 12, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="month" stroke={axisColor} fontSize={12} />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    stroke={axisColor}
                    fontSize={12}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke={axisColor}
                    fontSize={12}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="views"
                    name="月度阅读量"
                    fill="rgba(13, 148, 136, 0.16)"
                    stroke="#0D9488"
                    strokeWidth={2}
                    animationDuration={700}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="count"
                    name="发文篇数"
                    fill="#3B82F6"
                    radius={[6, 6, 0, 0]}
                    barSize={22}
                    animationDuration={700}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card
            title={
              <Space size={8}>
                <PieChartOutlined style={{ color: '#F59E0B' }} />
                <span>文章分类占比分布</span>
              </Space>
            }
            className="archive-chart-card"
            variant="borderless"
          >
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={categoryStats}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={56}
                    outerRadius={90}
                    paddingAngle={4}
                    animationDuration={700}
                  >
                    {categoryStats.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} 篇`, '数量']} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>

        <Col xs={24}>
          <Card
            title={
              <Space size={8}>
                <BarChartOutlined style={{ color: '#8B5CF6' }} />
                <span>作者创作活跃度对比（阅读量 / 点赞数）</span>
              </Space>
            }
            className="archive-chart-card"
            variant="borderless"
          >
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={authorStats}
                  margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="author" stroke={axisColor} fontSize={12} />
                  <YAxis stroke={axisColor} fontSize={12} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="views"
                    name="累计阅读量"
                    fill="#0D9488"
                    radius={[6, 6, 0, 0]}
                    barSize={28}
                    animationDuration={700}
                  />
                  <Bar
                    dataKey="likes"
                    name="累计获赞数"
                    fill="#F59E0B"
                    radius={[6, 6, 0, 0]}
                    barSize={28}
                    animationDuration={700}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
      </Row>

      {/* 年/月时间线归档区 */}
      <Card
        className="archive-timeline-card"
        variant="borderless"
        title={
          <Space size={8}>
            <CalendarOutlined style={{ color: 'var(--accent-primary)' }} />
            <span>按年 / 月时间线归档</span>
            <Tag color="cyan">{filteredPosts.length} 篇</Tag>
          </Space>
        }
        extra={
          <Space wrap size={10}>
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
              options={[
                { value: 'ALL', label: '全部分类' },
                ...allCategories.map((c) => ({ value: c, label: c })),
              ]}
            />
          </Space>
        }
      >
        {archiveGroups.length > 0 ? (
          <div className="archive-year-sections">
            {archiveGroups.map((group) => (
              <section key={group.year} className="archive-year-block">
                <div className="archive-year-heading">
                  <span className="archive-year-num">{group.year}</span>
                  <span className="archive-year-badge">共 {group.total} 篇文章</span>
                </div>

                <Collapse
                  ghost
                  defaultActiveKey={group.months.map((m) => m.key)}
                  items={group.months.map((m) => ({
                    key: m.key,
                    label: (
                      <Space size={8}>
                        <Text strong style={{ fontSize: 15 }}>
                          {m.label}
                        </Text>
                        <Tag style={{ borderRadius: 999 }}>{m.items.length} 篇</Tag>
                      </Space>
                    ),
                    children: (
                      <Timeline
                        className="archive-month-timeline"
                        items={m.items.map((post) => ({
                          color: '#0D9488',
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
          <Empty description="当前筛选条件下暂无归档文章" />
        )}
      </Card>
    </div>
      </div>
    </>
  );
}
