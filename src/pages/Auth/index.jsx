import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Divider,
  Form,
  Input,
  Progress,
  Space,
  Tabs,
  Tag,
  Typography,
  App as AntdApp,
} from 'antd';
import {
  CrownOutlined,
  LockOutlined,
  MailOutlined,
  SafetyCertificateOutlined,
  SmileOutlined,
  UserAddOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import './index.css';
import PageHero from '../../components/PageHero';

const { Title, Paragraph, Text } = Typography;

/**
 * 评估密码强度（用于注册时的即时安全提示）
 */
function evaluatePasswordStrength(pwd = '') {
  if (!pwd) return { percent: 0, label: '', color: '#d9d9d9' };
  let score = 0;
  if (pwd.length >= 6) score += 25;
  if (pwd.length >= 10) score += 25;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 25;
  if (/\d/.test(pwd)) score += 15;
  if (/[^a-zA-Z0-9]/.test(pwd)) score += 10;
  const percent = Math.min(100, score);
  if (percent < 45) return { percent, label: '较弱', color: '#ef4444' };
  if (percent < 75) return { percent, label: '中等', color: '#f59e0b' };
  return { percent, label: '较强', color: '#10b981' };
}

const PAGE_LABEL_MAP = {
  '/write': '写文章',
  '/archive': '文章归档与统计',
  '/about': '个人中心（我的）',
};

export default function Auth() {
  const location = useLocation();
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const { isAuthenticated, login, register } = useAuth();

  const [activeTab, setActiveTab] = useState('login');
  const [loginForm] = Form.useForm();
  const [registerForm] = Form.useForm();
  const [passwordWatch, setPasswordWatch] = useState('');

  // 获取被 PrivateRoute 拦截前的来源页面
  const fromObj = location.state?.from;
  const redirectTarget = fromObj
    ? `${fromObj.pathname || '/'}${fromObj.search || ''}`
    : '/';
  const interceptedName =
    location.state?.pageName ||
    PAGE_LABEL_MAP[fromObj?.pathname] ||
    (fromObj?.pathname?.startsWith('/edit/') ? '文章编辑' : null);

  // 已登录状态下直接返回目标页
  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  const handleLoginSubmit = (values) => {
    const res = login(values);
    if (!res.ok) {
      message.error(res.message);
      return;
    }
    message.success(`欢迎回来，${res.user.profile?.name || res.user.username}！`);
    navigate(redirectTarget, { replace: true });
  };

  const handleRegisterSubmit = (values) => {
    const res = register({
      username: values.username,
      password: values.password,
      email: values.email,
      nickname: values.nickname,
    });
    if (!res.ok) {
      message.error(res.message);
      return;
    }
    message.success('注册成功并已自动登录！');
    navigate(redirectTarget, { replace: true });
  };

  const fillDemoAccount = (username, password) => {
    setActiveTab('login');
    loginForm.setFieldsValue({ username, password });
    message.info(`已填充演示账号 ${username}，点击「立即登录」即可体验`);
  };

  const pwdStrength = evaluatePasswordStrength(passwordWatch);

  return (
    <>
      <PageHero size="full"><h1 className="page-hero-title on-photo">登录</h1></PageHero>
      <div className="page-sheet">
    <div className="page-container auth-page">
      <div className="auth-grid">
        {/* 左侧信息展示卡片 */}
        <section className="auth-showcase">
          <div className="auth-badge">
            <SafetyCertificateOutlined />
            <span>Context API 状态管理 · localStorage 持久化</span>
          </div>
          <Title level={2} className="auth-hero-title">
            记录思考，沉淀每一段技术与生活的拾光
          </Title>
          <Paragraph className="auth-hero-desc">
            登录后即可解锁完整创作与管理体验：使用 Markdown 分栏编辑器发布带格式文章、浏览按时间归档的数据统计看板，并在个人中心维护你的技术名片。
          </Paragraph>

          <div className="auth-demo-box">
            <div className="auth-demo-header">
              <span>快速体验预设演示账号（支持角色权限区分）</span>
            </div>
            <div className="auth-demo-cards">
              <div className="demo-account-item">
                <div>
                  <Space size={6}>
                    <Text strong>admin</Text>
                    <Tag color="gold" icon={<CrownOutlined />}>
                      管理员
                    </Tag>
                  </Space>
                  <div className="demo-account-desc">
                    密码：<code>admin123</code> · 可发布、编辑并删除全站所有文章
                  </div>
                </div>
                <Button
                  size="small"
                  type="primary"
                  ghost
                  onClick={() => fillDemoAccount('admin', 'admin123')}
                >
                  一键填入
                </Button>
              </div>

              <div className="demo-account-item">
                <div>
                  <Space size={6}>
                    <Text strong>pigStar</Text>
                    <Tag color="cyan">普通作者</Tag>
                  </Space>
                  <div className="demo-account-desc">
                    密码：<code>123456</code> · 可发布文章，仅可编辑/删除自己的文章
                  </div>
                </div>
                <Button
                  size="small"
                  onClick={() => fillDemoAccount('pigStar', '123456')}
                >
                  一键填入
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* 右侧登录/注册表单卡片 */}
        <Card className="auth-form-card" variant="borderless">
          {interceptedName && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 20 }}
              title={`访问「${interceptedName}」需要先登录`}
              description="登录成功后将自动重定向返回你刚才访问的页面。"
            />
          )}

          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            centered
            size="large"
            items={[
              {
                key: 'login',
                label: '账号登录',
                children: (
                  <Form
                    form={loginForm}
                    layout="vertical"
                    onFinish={handleLoginSubmit}
                    autoComplete="off"
                    requiredMark={false}
                    className="auth-form"
                  >
                    <Form.Item
                      label="用户名"
                      name="username"
                      rules={[
                        { required: true, message: '请输入用户名' },
                        { min: 2, max: 20, message: '用户名长度需在 2~20 个字符之间' },
                      ]}
                    >
                      <Input
                        size="large"
                        prefix={<UserOutlined />}
                        placeholder="请输入用户名（如 admin 或 pigStar）"
                        allowClear
                      />
                    </Form.Item>

                    <Form.Item
                      label="密码"
                      name="password"
                      rules={[
                        { required: true, message: '请输入密码' },
                        { min: 6, message: '密码长度不少于 6 位' },
                      ]}
                    >
                      <Input.Password
                        size="large"
                        prefix={<LockOutlined />}
                        placeholder="请输入密码"
                      />
                    </Form.Item>

                    <Form.Item style={{ marginTop: 24, marginBottom: 8 }}>
                      <Button type="primary" htmlType="submit" size="large" block>
                        立即登录
                      </Button>
                    </Form.Item>

                    <Divider plain style={{ margin: '16px 0 8px' }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        还没有账号？
                      </Text>
                    </Divider>
                    <Button type="link" block onClick={() => setActiveTab('register')}>
                      立即免费注册新作者账号
                    </Button>
                  </Form>
                ),
              },
              {
                key: 'register',
                label: '新用户注册',
                children: (
                  <Form
                    form={registerForm}
                    layout="vertical"
                    onFinish={handleRegisterSubmit}
                    autoComplete="off"
                    requiredMark={false}
                    className="auth-form"
                  >
                    <Form.Item
                      label="用户名"
                      name="username"
                      rules={[
                        { required: true, message: '请输入用户名' },
                        { min: 3, max: 16, message: '用户名长度为 3~16 个字符' },
                        {
                          pattern: /^[a-zA-Z0-9_\u4e00-\u9fa5]+$/,
                          message: '仅支持中英文、数字和下划线',
                        },
                      ]}
                    >
                      <Input
                        size="large"
                        prefix={<UserAddOutlined />}
                        placeholder="3~16 位中英文、数字或下划线"
                      />
                    </Form.Item>

                    <Form.Item
                      label="显示昵称（选填）"
                      name="nickname"
                      rules={[{ max: 20, message: '昵称最多 20 个字符' }]}
                    >
                      <Input
                        size="large"
                        prefix={<SmileOutlined />}
                        placeholder="留空则默认使用用户名"
                      />
                    </Form.Item>

                    <Form.Item
                      label="电子邮箱"
                      name="email"
                      rules={[
                        { required: true, message: '请输入电子邮箱' },
                        { type: 'email', message: '请输入合法的邮箱地址' },
                      ]}
                    >
                      <Input
                        size="large"
                        prefix={<MailOutlined />}
                        placeholder="example@domain.com"
                      />
                    </Form.Item>

                    <Form.Item
                      label="设置密码"
                      name="password"
                      rules={[
                        { required: true, message: '请设置登录密码' },
                        { min: 6, max: 24, message: '密码长度需在 6~24 位之间' },
                      ]}
                    >
                      <Input.Password
                        size="large"
                        prefix={<LockOutlined />}
                        placeholder="至少 6 位，建议包含字母与数字"
                        onChange={(e) => setPasswordWatch(e.target.value)}
                      />
                    </Form.Item>

                    {passwordWatch && (
                      <div className="password-strength-row">
                        <span>密码强度：{pwdStrength.label}</span>
                        <Progress
                          percent={pwdStrength.percent}
                          showInfo={false}
                          strokeColor={pwdStrength.color}
                          size="small"
                        />
                      </div>
                    )}

                    <Form.Item
                      label="确认密码"
                      name="confirmPassword"
                      dependencies={['password']}
                      rules={[
                        { required: true, message: '请再次输入密码以确认' },
                        ({ getFieldValue }) => ({
                          validator(_, value) {
                            if (!value || getFieldValue('password') === value) {
                              return Promise.resolve();
                            }
                            return Promise.reject(new Error('两次输入的密码不一致'));
                          },
                        }),
                      ]}
                    >
                      <Input.Password
                        size="large"
                        prefix={<LockOutlined />}
                        placeholder="请再次输入相同密码"
                      />
                    </Form.Item>

                    <Form.Item style={{ marginTop: 20, marginBottom: 0 }}>
                      <Button type="primary" htmlType="submit" size="large" block>
                        完成注册并登录
                      </Button>
                    </Form.Item>
                  </Form>
                ),
              },
            ]}
          />
        </Card>
      </div>
    </div>
      </div>
    </>
  );
}
