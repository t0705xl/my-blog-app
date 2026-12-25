import { lazy, Suspense, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Form, Input, Progress, Tabs, App as AntdApp } from 'antd';
import { Wordmark } from '../../components/Brand';
import { useAuth } from '../../context/AuthContext';
import { ALTITUDES, CITY, skyPhase, sunAltitude, sunOf } from '../../utils/sun';
import { beijingNow, clock } from '../../utils/time';
import './index.css';

const SkyCanvas = lazy(() => import('../../components/AtmosphericSky/SkyCanvas'));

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
  if (percent < 45) return { percent, label: '较弱', color: '#d9534a' };
  if (percent < 75) return { percent, label: '中等', color: '#e39c00' };
  return { percent, label: '较强', color: '#1a9b86' };
}

/** 登录页的背景：武汉这一分钟的天空，和归档页「看今天的天空」同一套算法 */
function TodaySky() {
  const [now, setNow] = useState(beijingNow);
  const [supported, setSupported] = useState(true);
  const [rise, set] = sunOf(now.y, now.m, now.d)(ALTITUDES[3]);

  useEffect(() => {
    const timer = setInterval(() => setNow(beijingNow()), 30000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="auth-sky" aria-hidden="true">
      <div className="auth-sky-glow" style={{ '--now-x': `${((now.t / 24) * 100).toFixed(2)}%` }} />
      {supported && (
        <Suspense fallback={null}>
          <SkyCanvas moment={now} maxRatio={1.5} onUnsupported={() => setSupported(false)} />
        </Suspense>
      )}
      <span className="auth-sky-note num">
        背景是{CITY.name}现在的天空：{clock(now.t)}，{skyPhase(sunAltitude(now.y, now.m, now.d, now.t), now.t)}
        <span className="hide-on-phone">
          。{clock(rise)} 日出，{clock(set)} 日落
        </span>
      </span>
    </div>
  );
}

const PAGE_LABEL_MAP = {
  '/write': '写文章',
  '/archive': '文章归档与统计',
  '/about': '个人中心（我的）',
};

/**
 * 认证页面（/auth）
 * - 支持账号登录与新用户注册双标签页，含实时密码强度评估与演示账号一键填入
 * - 接收 PrivateRoute 透传的 location.state.from，认证完成后自动回跳原目标路由
 */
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

  /** 提交登录表单并在通过后跳回拦截前的目标页 */
  const handleLoginSubmit = (values) => {
    const res = login(values);
    if (!res.ok) {
      message.error(res.message);
      return;
    }
    message.success(`欢迎回来，${res.user.profile?.name || res.user.username}！`);
    navigate(redirectTarget, { replace: true });
  };

  /** 提交注册表单：创建新用户并自动建立登录会话 */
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

  /** 快速填充内置演示账号，方便一键体验不同角色权限 */
  const fillDemoAccount = (username, password) => {
    setActiveTab('login');
    loginForm.setFieldsValue({ username, password });
    message.info(`已填好 ${username}，点「立即登录」就行`);
  };

  const pwdStrength = evaluatePasswordStrength(passwordWatch);

  return (
    <section className="auth-page" data-field="slide" data-day="d,d" data-night="d,d">
      <TodaySky />
      <div className="auth-panel" data-over-sky="">
        <div className="auth-brand">
          <Wordmark height={34} />
          <h1>登录后就能写文章、看归档</h1>
        </div>

        {interceptedName && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            title={`访问「${interceptedName}」需要先登录`}
            description="登录后会自动回到你刚才要去的页面。"
          />
        )}

        <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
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
                        placeholder="请输入密码"
                      />
                    </Form.Item>

                    <Form.Item style={{ marginTop: 24, marginBottom: 8 }}>
                      <Button type="primary" htmlType="submit" size="large" shape="round" block>
                        立即登录
                      </Button>
                    </Form.Item>

                    <p className="auth-switch">
                      还没有账号？
                      <button type="button" className="text-link" onClick={() => setActiveTab('register')}>
                        注册一个
                      </button>
                    </p>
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
                        placeholder="3~16 位中英文、数字或下划线"
                      />
                    </Form.Item>

                    <Form.Item
                      label="昵称"
                      extra="选填，会显示在你写的文章上"
                      name="nickname"
                      rules={[{ max: 20, message: '昵称最多 20 个字符' }]}
                    >
                      <Input
                        size="large"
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
                        placeholder="请再次输入相同密码"
                      />
                    </Form.Item>

                    <Form.Item style={{ marginTop: 20, marginBottom: 0 }}>
                      <Button type="primary" htmlType="submit" size="large" shape="round" block>
                        完成注册并登录
                      </Button>
                    </Form.Item>
                  </Form>
                ),
              },
            ]}
          />

        {/* 演示账号：两行列表 */}
        <div className="auth-demo">
          <div className="auth-demo-title">演示账号</div>
          <div className="demo-account-item">
            <span className="demo-account-name">admin</span>
            <span className="demo-account-meta">
              <code>admin123</code> 管理员，能管理全站文章
            </span>
            <button type="button" className="text-link" onClick={() => fillDemoAccount('admin', 'admin123')}>
              一键填入
            </button>
          </div>
          <div className="demo-account-item">
            <span className="demo-account-name">pigStar</span>
            <span className="demo-account-meta">
              <code>123456</code> 作者，只能改自己的文章
            </span>
            <button type="button" className="text-link" onClick={() => fillDemoAccount('pigStar', '123456')}>
              一键填入
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
