import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  Popconfirm,
  Result,
  Row,
  Select,
  Space,
  Typography,
  App as AntdApp,
} from 'antd';
import {
  ArrowLeftOutlined,
  DeleteOutlined,
  SaveOutlined,
  SendOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { POPULAR_TAGS } from '../../api/mockData';
import MarkdownEditor from '../../components/MarkdownEditor';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { stripMarkdown } from '../../utils/highlight';
import { readStorage, removeStorage, STORAGE_KEYS, writeStorage } from '../../utils/storage';
import './index.css';
import PageHero from '../../components/PageHero';

const { Title, Text } = Typography;

export default function WritePost() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm();

  const { currentUser, canManagePost } = useAuth();
  const {
    allCategories,
    allTags,
    getPostById,
    createPost,
    updatePost,
    deletePost,
  } = useBlog();

  const existingPost = isEditMode ? getPostById(id) : null;

  // 编辑模式填充现有数据；新建模式自动恢复本地草稿
  useEffect(() => {
    if (isEditMode) {
      if (existingPost) {
        form.setFieldsValue({
          title: existingPost.title,
          category: existingPost.category,
          tags: existingPost.tags || [],
          summary: existingPost.summary,
          content: existingPost.content,
        });
      }
    } else {
      const draft = readStorage(STORAGE_KEYS.DRAFT_POST, null);
      if (draft && (draft.title || draft.content)) {
        form.setFieldsValue(draft);
      } else {
        form.resetFields();
        form.setFieldsValue({
          category: allCategories[0],
          tags: ['React 19'],
          content: '',
        });
      }
    }
  }, [isEditMode, existingPost, form, allCategories]);

  // 编辑模式下校验文章是否存在及当前用户是否有权限编辑
  if (isEditMode && !existingPost) {
    return (
      <div className="page-container">
        <Result
          status="404"
          title="要编辑的文章不存在"
          subTitle="该文章可能已被删除，请返回首页查看最新文章列表。"
          extra={
            <Button type="primary" onClick={() => navigate('/')}>
              返回首页
            </Button>
          }
        />
      </div>
    );
  }

  if (isEditMode && !canManagePost(existingPost)) {
    return (
      <div className="page-container">
        <Result
          status="403"
          title="无权编辑他人文章"
          subTitle={`该文章作者为「${existingPost.author}」。普通用户仅可编辑自己发布的文章，管理员账号可管理全站文章。`}
          extra={
            <Space>
              <Button onClick={() => navigate(`/post/${existingPost.id}`)}>返回文章详情</Button>
              <Button type="primary" onClick={() => navigate('/')}>
                返回首页
              </Button>
            </Space>
          }
        />
      </div>
    );
  }

  // 新建模式下自动保存草稿
  const handleValuesChange = (_, allValues) => {
    if (!isEditMode) {
      writeStorage(STORAGE_KEYS.DRAFT_POST, allValues);
    }
  };

  const handleAutoSummary = () => {
    const content = form.getFieldValue('content') || '';
    const plain = stripMarkdown(content);
    if (!plain) {
      message.warning('请先填写正文内容再提取摘要');
      return;
    }
    form.setFieldValue('summary', plain.slice(0, 140) + (plain.length > 140 ? '...' : ''));
    message.success('已从正文自动提取摘要');
  };

  const handleClearDraft = () => {
    removeStorage(STORAGE_KEYS.DRAFT_POST);
    form.resetFields();
    form.setFieldsValue({
      category: allCategories[0],
      tags: [],
      content: '',
    });
    message.info('已清空当前草稿');
  };

  const handleSubmit = (values) => {
    if (isEditMode) {
      updatePost(existingPost.id, {
        title: values.title,
        category: values.category,
        tags: values.tags,
        summary: values.summary,
        content: values.content,
      });
      message.success('文章修改已保存！');
      navigate(`/post/${existingPost.id}`);
    } else {
      const created = createPost({
        title: values.title,
        category: values.category,
        tags: values.tags,
        summary: values.summary,
        content: values.content,
        author: currentUser?.profile?.name || currentUser?.username,
        authorId: currentUser?.id,
      });
      message.success('文章发布成功！');
      navigate(`/post/${created.id}`);
    }
  };

  const handleDelete = () => {
    if (!existingPost) return;
    deletePost(existingPost.id);
    message.success('文章已删除');
    navigate('/');
  };

  const tagOptions = Array.from(
    new Set([...POPULAR_TAGS, ...allTags.map((t) => t.name)])
  ).map((tag) => ({ value: tag, label: tag }));

  return (
    <>
      <PageHero size="short"><h1 className="page-hero-title on-photo">写一篇</h1></PageHero>
      <div className="page-sheet">
    <div className="page-container write-post-page">
      <div className="write-header-bar">
        <div>
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(-1)}
            style={{ paddingLeft: 0, marginBottom: 4 }}
          >
            返回
          </Button>
          <Title level={2} style={{ margin: 0 }}>
            {isEditMode ? '编辑文章' : '撰写新文章'}
          </Title>
          <Text type="secondary">
            当前作者：{currentUser?.profile?.name || currentUser?.username}
            {!isEditMode && ' · 新建内容会自动保存本地草稿'}
          </Text>
        </div>

        <Space wrap>
          {!isEditMode && (
            <Popconfirm
              title="确定清空当前草稿吗？"
              okText="清空"
              cancelText="取消"
              onConfirm={handleClearDraft}
            >
              <Button>清空草稿</Button>
            </Popconfirm>
          )}
          {isEditMode && (
            <Popconfirm
              title="确认删除这篇文章？"
              description="删除后无法恢复"
              okText="确认删除"
              cancelText="取消"
              okButtonProps={{ danger: true }}
              onConfirm={handleDelete}
            >
              <Button danger icon={<DeleteOutlined />}>
                删除文章
              </Button>
            </Popconfirm>
          )}
          <Button
            type="primary"
            size="large"
            icon={isEditMode ? <SaveOutlined /> : <SendOutlined />}
            onClick={() => form.submit()}
          >
            {isEditMode ? '保存修改' : '发布文章'}
          </Button>
        </Space>
      </div>

      {isEditMode && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 18, borderRadius: 12 }}
          title={`正在编辑文章「${existingPost.title}」（发布于 ${existingPost.date}）`}
        />
      )}

      <Card className="write-form-card" variant="borderless">
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          onValuesChange={handleValuesChange}
          requiredMark="optional"
        >
          <Form.Item
            label="文章标题"
            name="title"
            rules={[
              { required: true, message: '请输入文章标题' },
              { min: 2, max: 80, message: '标题长度需在 2~80 个字符之间' },
            ]}
          >
            <Input
              size="large"
              placeholder="输入一个清晰有吸引力的标题..."
              showCount
              maxLength={80}
            />
          </Form.Item>

          <Row gutter={[16, 0]}>
            <Col xs={24} md={10}>
              <Form.Item
                label="文章分类"
                name="category"
                rules={[{ required: true, message: '请选择文章分类' }]}
              >
                <Select
                  size="large"
                  placeholder="选择所属分类"
                  options={allCategories.map((cat) => ({ value: cat, label: cat }))}
                />
              </Form.Item>
            </Col>

            <Col xs={24} md={14}>
              <Form.Item
                label="文章标签（支持多选或输入后回车新建标签）"
                name="tags"
                rules={[
                  { required: true, message: '请至少选择或输入 1 个标签' },
                  {
                    validator(_, val) {
                      if (Array.isArray(val) && val.length > 6) {
                        return Promise.reject(new Error('最多选择 6 个标签'));
                      }
                      return Promise.resolve();
                    },
                  },
                ]}
              >
                <Select
                  mode="tags"
                  size="large"
                  placeholder="选择推荐标签或直接输入自定义标签"
                  options={tagOptions}
                  tokenSeparators={[',', '，']}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label={
              <div className="summary-label-row">
                <span>文章简介 / 摘要（留空将自动从正文提取）</span>
                <Button
                  type="link"
                  size="small"
                  icon={<ThunderboltOutlined />}
                  onClick={handleAutoSummary}
                  style={{ padding: 0 }}
                >
                  从正文一键提取
                </Button>
              </div>
            }
            name="summary"
            rules={[{ max: 260, message: '摘要不超过 260 字' }]}
          >
            <Input.TextArea
              rows={2}
              placeholder="简要概括文章核心内容，将展示在首页文章卡片和详情页顶部..."
              showCount
              maxLength={260}
            />
          </Form.Item>

          <Form.Item
            label="文章正文（Markdown 富格式编辑器 · 实时预览）"
            name="content"
            rules={[
              { required: true, message: '请填写文章正文内容' },
              {
                validator(_, val) {
                  if (stripMarkdown(val || '').length < 10) {
                    return Promise.reject(new Error('文章正文至少需要 10 个有效字符'));
                  }
                  return Promise.resolve();
                },
              },
            ]}
          >
            <MarkdownEditor />
          </Form.Item>

          <div className="write-bottom-submit">
            <Space size={12}>
              <Button size="large" onClick={() => navigate(-1)}>
                取消
              </Button>
              <Button
                type="primary"
                size="large"
                icon={isEditMode ? <SaveOutlined /> : <SendOutlined />}
                htmlType="submit"
              >
                {isEditMode ? '保存修改' : '确认发布文章'}
              </Button>
            </Space>
          </div>
        </Form>
      </Card>
    </div>
      </div>
    </>
  );
}
