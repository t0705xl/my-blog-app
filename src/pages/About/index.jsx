import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Form,
  Input,
  Popconfirm,
  Row,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  App as AntdApp,
} from 'antd';
import {
  CrownOutlined,
  DeleteOutlined,
  EditOutlined,
  GithubOutlined,
  GlobalOutlined,
  LinkedinOutlined,
  MailOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyOutlined,
  SaveOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { defaultAboutInfoTemplate } from '../../api/mockData';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { AVATAR_PRESETS, FALLBACK_AVATAR } from '../../utils/avatar';
import './index.css';
import PageHero from '../../components/PageHero';

const { Title, Paragraph, Text } = Typography;

/** 将中英文逗号/顿号/分号分隔的技术栈或兴趣字符串拆分为标签数组 */
function splitChips(str = '') {
  return String(str)
    .split(/[,，、;；]/)
    .map((s) => s.trim())
    .filter((s) => s && s !== '暂无');
}

/**
 * 个人中心（“我的”）页面（受 PrivateRoute 保护）
 * - 左侧展示个人名片、核心数据统计与社交外链
 * - 右侧受控 Tabs 集成：个人资料展示/编辑表单、文章管理表格、角色权限与演示数据重置
 */
export default function About() {
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { currentUser, isAdmin, updateProfile, canManagePost, resetUsers } = useAuth();
  const { posts, deletePost, syncAuthorName, resetPosts } = useBlog();

  const [activeTab, setActiveTab] = useState('profile');
  const [editing, setEditing] = useState(false);
  const [form] = Form.useForm();
  const watchedAvatar = Form.useWatch('avatar', form);

  const profile = useMemo(
    () => ({
      ...defaultAboutInfoTemplate,
      ...(currentUser?.profile || {}),
    }),
    [currentUser]
  );

  const avatarPreviewUrl = watchedAvatar || profile.avatar || FALLBACK_AVATAR;

  // 进入编辑态时将最新资料同步回表单字段
  useEffect(() => {
    if (editing) {
      form.setFieldsValue(profile);
    }
  }, [profile, form, editing]);

  // 当前用户本人发布的文章（优先按 authorId 精确归属）及有权管理的文章集合（管理员可见全站文章）
  const myPosts = useMemo(
    () =>
      posts.filter((p) =>
        p.authorId ? p.authorId === currentUser?.id : p.author === currentUser?.username
      ),
    [posts, currentUser]
  );

  const manageablePosts = useMemo(
    () => posts.filter((p) => canManagePost(p)),
    [posts, canManagePost]
  );

  // 汇总当前作者名下文章的累计阅读量与获赞数
  const myTotalViews = useMemo(
    () => myPosts.reduce((sum, p) => sum + (p.views || 0), 0),
    [myPosts]
  );
  const myTotalLikes = useMemo(
    () => myPosts.reduce((sum, p) => sum + (p.likes || 0), 0),
    [myPosts]
  );

  /** 保存个人资料修改；若昵称有变则同步刷新该作者名下所有文章的署名 */
  const handleSaveProfile = (values) => {
    const res = updateProfile(values);
    if (!res.ok) {
      message.error(res.message);
      return;
    }
    if (values.name && values.name !== profile.name) {
      syncAuthorName(currentUser.id, values.name);
    }
    setEditing(false);
    message.success('个人信息已更新并保存到本地存储！');
  };

  /** 一键恢复全站文章与预设账号至初始演示数据 */
  const handleResetDemoData = () => {
    resetPosts();
    resetUsers();
    message.success('已重置全站演示文章与账号数据为初始状态');
  };

  const techChips = splitChips(profile.techStack);
  const interestChips = splitChips(profile.interests);

  // 文章管理表格列配置（管理员额外展示作者列）
  const postColumns = [
    {
      title: '文章标题',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <Link to={`/post/${record.id}`} className="about-table-link">
          {text}
        </Link>
      ),
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: 110,
      render: (cat) => <Tag className="about-table-cat">{cat || '未分类'}</Tag>,
    },
    ...(isAdmin
      ? [
          {
            title: '作者',
            dataIndex: 'author',
            key: 'author',
            width: 120,
          },
        ]
      : []),
    {
      title: '发布时间',
      dataIndex: 'date',
      key: 'date',
      width: 120,
      render: (d) => d?.slice(0, 10),
    },
    {
      title: '阅读 / 点赞',
      key: 'metrics',
      width: 110,
      render: (_, r) => `${r.views || 0} / ${r.likes || 0}`,
    },
    {
      title: '操作',
      key: 'actions',
      width: 130,
      render: (_, record) => (
        <Space size={4}>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => navigate(`/edit/${record.id}`)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除该文章？"
            okText="删除"
            cancelText="取消"
            okButtonProps={{ danger: true }}
            onConfirm={() => {
              deletePost(record.id);
              message.success('文章已删除');
            }}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const isExternalValid = (url) => url && url !== '#' && /^https?:\/\//i.test(url);

  return (
    <>
      {/* 照片条作为个人主页封面，头像压在封面下沿 */}
      <PageHero size="short" className="about-cover" />
      <div className="page-sheet">
    <div className="page-container about-page">
      <Row gutter={[{ xs: 0, lg: 24 }, 24]}>
        {/* 左侧个人名片栏 */}
        <Col xs={24} lg={8}>
          <Card className="profile-sidebar-card" variant="borderless">
            <div className="profile-avatar-block">
              <Avatar
                size={104}
                src={profile.avatar || FALLBACK_AVATAR}
                icon={<UserOutlined />}
                className="profile-avatar-img"
              />
              <h1 className="profile-name">{profile.name}</h1>
              <div className="profile-handle-row">
                <span className="profile-handle">@{currentUser?.username}</span>
                <span className={`profile-role-badge ${isAdmin ? 'is-admin' : ''}`}>
                  {isAdmin ? <CrownOutlined /> : <UserOutlined />}
                  {isAdmin ? '管理员' : '作者'}
                </span>
              </div>
              <Paragraph className="profile-intro-text">{profile.intro}</Paragraph>

              <Button
                type={editing ? 'default' : 'primary'}
                block
                shape="round"
                icon={<EditOutlined />}
                onClick={() => {
                  if (!editing) {
                    setActiveTab('profile');
                    setEditing(true);
                  } else {
                    setEditing(false);
                  }
                }}
              >
                {editing ? '取消编辑' : '编辑个人资料'}
              </Button>
            </div>

            <div className="profile-stats-mini">
              <Statistic title="篇文章" value={myPosts.length} />
              <Statistic title="次阅读" value={myTotalViews} />
              <Statistic title="个赞" value={myTotalLikes} />
            </div>

            <div className="profile-meta-list">
              <div className="profile-meta-item">
                <MailOutlined />
                <span>{profile.email}</span>
              </div>
              {isExternalValid(profile.github) && (
                <a
                  href={profile.github}
                  target="_blank"
                  rel="noreferrer"
                  className="profile-meta-link"
                >
                  <GithubOutlined />
                  <span>GitHub 主页</span>
                </a>
              )}
              {isExternalValid(profile.linkedin) && (
                <a
                  href={profile.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="profile-meta-link"
                >
                  <LinkedinOutlined />
                  <span>LinkedIn</span>
                </a>
              )}
              {isExternalValid(profile.personalHomepage) && (
                <a
                  href={profile.personalHomepage}
                  target="_blank"
                  rel="noreferrer"
                  className="profile-meta-link"
                >
                  <GlobalOutlined />
                  <span>个人网站</span>
                </a>
              )}
            </div>
          </Card>
        </Col>

        {/* 右侧主体功能 Tabs */}
        <Col xs={24} lg={16}>
          <Card className="about-main-card" variant="borderless">
            <Tabs
              className="about-tabs"
              activeKey={activeTab}
              onChange={setActiveTab}
              size="large"
              items={[
                {
                  key: 'profile',
                  label: editing ? '编辑个人信息' : '个人资料与简介',
                  children: editing ? (
                    <Form
                      form={form}
                      layout="vertical"
                      onFinish={handleSaveProfile}
                      className="about-edit-form"
                    >
                      <Row gutter={[16, 0]}>
                        <Col xs={24} md={12}>
                          <Form.Item
                            label="昵称"
                            name="name"
                            rules={[
                              { required: true, message: '请输入显示昵称' },
                              { max: 24, message: '昵称不超过 24 字' },
                            ]}
                          >
                            <Input placeholder="你的公开显示名称" />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item
                            label="电子邮箱"
                            name="email"
                            rules={[
                              { required: true, message: '请输入邮箱地址' },
                              { type: 'email', message: '请输入有效的邮箱格式' },
                            ]}
                          >
                            <Input placeholder="name@example.com" />
                          </Form.Item>
                        </Col>
                      </Row>

                      <Form.Item label="头像" extra="选一个内置头像，或在下面粘贴图片地址">
                        <div className="avatar-picker-row">
                          <Avatar
                            size={52}
                            src={avatarPreviewUrl}
                            icon={<UserOutlined />}
                          />
                          <div className="avatar-preset-list">
                            {AVATAR_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                className={`avatar-preset-btn ${
                                  avatarPreviewUrl === preset.url ? 'is-selected' : ''
                                }`}
                                onClick={() => {
                                  form.setFieldValue('avatar', preset.url);
                                }}
                                title={preset.label}
                              >
                                <Avatar size={36} src={preset.url} />
                              </button>
                            ))}
                          </div>
                        </div>
                        <Form.Item name="avatar" noStyle>
                          <Input
                            placeholder="自定义头像 URL（可选）"
                            style={{ marginTop: 10 }}
                          />
                        </Form.Item>
                      </Form.Item>

                      <Form.Item
                        label="一句话简介"
                        name="intro"
                        rules={[{ max: 120, message: '简介不超过 120 字' }]}
                      >
                        <Input placeholder="简短介绍你自己..." />
                      </Form.Item>

                      <Form.Item
                        label="详细个人介绍"
                        name="details"
                        rules={[{ max: 500, message: '详细介绍不超过 500 字' }]}
                      >
                        <Input.TextArea
                          rows={4}
                          placeholder="分享你的学习经历、项目方向或写作理念..."
                          showCount
                          maxLength={500}
                        />
                      </Form.Item>

                      <Row gutter={[16, 0]}>
                        <Col xs={24} md={12}>
                          <Form.Item label="技术栈" name="techStack" extra="用逗号分隔">
                            <Input placeholder="React 19, Ant Design, Vite..." />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item label="兴趣爱好" name="interests" extra="用逗号分隔">
                            <Input placeholder="前端架构、摄影、读书..." />
                          </Form.Item>
                        </Col>
                      </Row>

                      <Row gutter={[16, 0]}>
                        <Col xs={24} md={8}>
                          <Form.Item label="GitHub 地址" name="github">
                            <Input placeholder="https://github.com/..." />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item label="LinkedIn 地址" name="linkedin">
                            <Input placeholder="https://linkedin.com/..." />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item label="个人主页" name="personalHomepage">
                            <Input placeholder="https://..." />
                          </Form.Item>
                        </Col>
                      </Row>

                      <Space>
                        <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
                          保存个人信息
                        </Button>
                        <Button onClick={() => setEditing(false)}>取消</Button>
                      </Space>
                    </Form>
                  ) : (
                    <div className="profile-detail-view">
                      <div className="profile-section-block">
                        <Title level={5}>关于我</Title>
                        <Paragraph className="profile-details-paragraph">
                          {profile.details}
                        </Paragraph>
                      </div>

                      <Descriptions
                        column={{ xs: 1, sm: 2 }}
                        bordered
                        size="small"
                        className="profile-descriptions"
                      >
                        <Descriptions.Item label="昵称">{profile.name}</Descriptions.Item>
                        <Descriptions.Item label="登录账号">
                          {currentUser?.username}
                        </Descriptions.Item>
                        <Descriptions.Item label="邮箱">{profile.email}</Descriptions.Item>
                        <Descriptions.Item label="注册时间">
                          {currentUser?.createdAt || '2025-09-01'}
                        </Descriptions.Item>
                      </Descriptions>

                      <div className="profile-section-block" style={{ marginTop: 20 }}>
                        <Title level={5}>技术栈</Title>
                        <Space size={[8, 8]} wrap>
                          {techChips.length > 0 ? (
                            techChips.map((chip) => (
                              <Tag key={chip}>
                                {chip}
                              </Tag>
                            ))
                          ) : (
                            <Text type="secondary">暂未填写</Text>
                          )}
                        </Space>
                      </div>

                      <div className="profile-section-block" style={{ marginTop: 20 }}>
                        <Title level={5}>兴趣方向</Title>
                        <Space size={[8, 8]} wrap>
                          {interestChips.length > 0 ? (
                            interestChips.map((chip) => <Tag key={chip}>{chip}</Tag>)
                          ) : (
                            <Text type="secondary">暂未填写</Text>
                          )}
                        </Space>
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'posts',
                  label: isAdmin
                    ? `全站文章管理 (${manageablePosts.length})`
                    : `我的文章 (${manageablePosts.length})`,
                  children: (
                    <div>
                      <div className="about-posts-toolbar">
                        <Text type="secondary">
                          {isAdmin
                            ? '当前为管理员身份，可管理全站所有作者的文章。'
                            : '当前为普通作者身份，可管理自己发布的文章。'}
                        </Text>
                        <Button
                          type="primary"
                          size="small"
                          icon={<PlusOutlined />}
                          onClick={() => navigate('/write')}
                        >
                          写新文章
                        </Button>
                      </div>

                      {manageablePosts.length > 0 ? (
                        <Table
                          rowKey="id"
                          columns={postColumns}
                          dataSource={manageablePosts}
                          pagination={{ pageSize: 6 }}
                          scroll={{ x: 640 }}
                          size="middle"
                        />
                      ) : (
                        <Empty description="你还没有发布过文章">
                          <Button type="primary" onClick={() => navigate('/write')}>
                            发布第一篇文章
                          </Button>
                        </Empty>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'permissions',
                  label: '角色权限与数据管理',
                  children: (
                    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                      <Alert
                        type={isAdmin ? 'success' : 'info'}
                        showIcon
                        icon={<SafetyOutlined />}
                        title={
                          isAdmin
                            ? '当前角色：管理员（admin）'
                            : '当前角色：普通作者（user）'
                        }
                        description={
                          isAdmin
                            ? '你拥有站点最高内容管理权限：可以访问全部受保护路由（写文章、归档、我的），并可编辑或删除全站任意文章。'
                            : '你可以访问所有受保护路由（写文章、归档、我的），发布新文章并管理自己的作品；他人文章仅支持阅读与点赞，不可越权编辑或删除。'
                        }
                      />

                      <Card size="small" title="本地 Mock 数据维护">
                        <Paragraph type="secondary" style={{ marginBottom: 14 }}>
                          本博客采用客户端 Mock 数据 + <code>localStorage</code>{' '}
                          持久化架构。如果演示测试过程中修改或删除了过多内容，可一键恢复到初始精选文章与默认账号。
                        </Paragraph>
                        <Popconfirm
                          title="确定重置为初始演示数据吗？"
                          description="你在本地新增、修改的文章与资料将被还原为初始 Mock 数据。"
                          okText="确认重置"
                          cancelText="取消"
                          onConfirm={handleResetDemoData}
                        >
                          <Button icon={<ReloadOutlined />}>重置初始演示数据</Button>
                        </Popconfirm>
                      </Card>
                    </Space>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </div>
      </div>
    </>
  );
}
