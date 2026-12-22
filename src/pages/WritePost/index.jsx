import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Col, Form, Input, Popconfirm, Result, Row, Select, Space, App as AntdApp } from 'antd';
import { POPULAR_TAGS } from '../../api/mockData';
import MarkdownEditor from '../../components/MarkdownEditor';
import { useAuth } from '../../context/AuthContext';
import { useBlog } from '../../context/BlogContext';
import { stripMarkdown } from '../../utils/highlight';
import { readStorage, removeStorage, STORAGE_KEYS, writeStorage } from '../../utils/storage';
import { useGoBack } from '../../utils/navigation';
import { beijingNow, clock, dayLabel, shortName } from '../../utils/time';
import './index.css';

const FIELDS = ['title', 'category', 'tags', 'summary', 'content'];
const pickFields = (source) => Object.fromEntries(FIELDS.map((key) => [key, source[key]]));

/** 编辑到一半的内容，按文章编号存；离开再回来能接着改 */
const readEditDraft = (id) => readStorage(STORAGE_KEYS.EDIT_DRAFTS, {})?.[id] || null;
function writeEditDraft(id, values) {
  const all = { ...readStorage(STORAGE_KEYS.EDIT_DRAFTS, {}) };
  if (values) all[id] = values;
  else delete all[id];
  writeStorage(STORAGE_KEYS.EDIT_DRAFTS, all);
}

/**
 * 写文章 / 编辑文章复用页面（受 PrivateRoute 保护）
 * - 新建模式（/write）：自动恢复并实时保存本地草稿，支持从正文一键提取摘要
 * - 编辑模式（/edit/:id）：执行角色与作者归属校验，无权限时展示 403；没保存的改动会留着，下次接着改
 */
export default function WritePost() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm();
  const [draftSavedAt, setDraftSavedAt] = useState(null);
  const [restored, setRestored] = useState(() => isEditMode && Boolean(readEditDraft(id)));
  const filledFor = useRef(null);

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

  // 编辑模式填充现有数据（有没保存的改动就用改动过的）；新建模式自动恢复本地草稿。每次打开只填一次
  useEffect(() => {
    const target = isEditMode ? id : 'new';
    if (filledFor.current === target) return;
    if (isEditMode) {
      if (existingPost) {
        filledFor.current = target;
        form.setFieldsValue(readEditDraft(id) || pickFields(existingPost));
      }
    } else {
      filledFor.current = target;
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
  }, [isEditMode, id, existingPost, form, allCategories]);

  // 编辑模式下校验文章是否存在及当前用户是否有权限编辑
  if (isEditMode && !existingPost) {
    return (
      <div className="wrap page-top">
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
      <div className="wrap page-top">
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

  // 边写边存：新文章存成草稿，旧文章存成「没保存的改动」
  const handleValuesChange = (_, allValues) => {
    if (isEditMode) writeEditDraft(id, pickFields(allValues));
    else writeStorage(STORAGE_KEYS.DRAFT_POST, allValues);
    setDraftSavedAt(clock(beijingNow().t));
  };

  /** 丢掉没保存的改动，回到文章现在的样子 */
  const handleDiscardChanges = () => {
    writeEditDraft(id, null);
    form.setFieldsValue(pickFields(existingPost));
    setRestored(false);
    setDraftSavedAt(null);
    message.info('已恢复成文章现在的样子');
  };

  /** 从当前 Markdown 正文中清洗语法标记并截取前 140 字作为摘要 */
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

  /** 清空本地草稿并重置表单至默认分类 */
  const handleClearDraft = () => {
    removeStorage(STORAGE_KEYS.DRAFT_POST);
    form.resetFields();
    form.setFieldsValue({
      category: allCategories[0],
      tags: [],
      content: '',
    });
    setDraftSavedAt(null);
    message.info('已清空当前草稿');
  };

  /** 提交表单：编辑模式保存更新，新建模式发布文章并跳转详情页 */
  const handleSubmit = (values) => {
    if (isEditMode) {
      updatePost(existingPost.id, {
        title: values.title,
        category: values.category,
        tags: values.tags,
        summary: values.summary,
        content: values.content,
      });
      writeEditDraft(existingPost.id, null);
      message.success('修改已保存');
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
      message.success('发布成功');
      navigate(`/post/${created.id}`);
    }
  };

  /** 编辑模式下删除当前文章并返回首页 */
  const handleDelete = () => {
    if (!existingPost) return;
    writeEditDraft(existingPost.id, null);
    deletePost(existingPost.id);
    message.success('文章已删除');
    navigate('/');
  };

  const tagOptions = Array.from(
    new Set([...POPULAR_TAGS, ...allTags.map((t) => t.name)])
  ).map((tag) => ({ value: tag, label: tag }));

  let status = `署名 ${shortName(currentUser?.profile?.name || currentUser?.username)}，草稿会自动存在这台设备上。`;
  if (isEditMode) status = `${dayLabel(existingPost.date)}发布的文章。没保存的改动会留在这台设备上。`;
  if (restored) status = '上次改到一半，已经接着上次的内容打开。';
  if (draftSavedAt) status = isEditMode ? `改动暂存于 ${draftSavedAt}，还没有发布。` : `草稿已保存，${draftSavedAt}。`;

  return (
    <div className="wrap page-top">
      <header className="write-head">
        <div>
          <h1 className="page-title">{isEditMode ? '编辑文章' : '写文章'}</h1>
          <p role="status">{status}</p>
        </div>
        <div className="write-head-actions">
          {isEditMode ? (
            <>
              {(restored || draftSavedAt) && (
                <Popconfirm title="放弃没保存的改动吗？" okText="放弃" cancelText="继续改" onConfirm={handleDiscardChanges}>
                  <Button size="large" shape="round">
                    放弃改动
                  </Button>
                </Popconfirm>
              )}
              <Popconfirm
                title="确认删除这篇文章？"
                description="删除后无法恢复"
                okText="确认删除"
                cancelText="取消"
                okButtonProps={{ danger: true }}
                onConfirm={handleDelete}
              >
                <Button size="large" shape="round" danger type="text">
                  删除文章
                </Button>
              </Popconfirm>
            </>
          ) : (
            <Popconfirm title="确定清空当前草稿吗？" okText="清空" cancelText="取消" onConfirm={handleClearDraft}>
              <Button size="large" shape="round">
                清空草稿
              </Button>
            </Popconfirm>
          )}
          <Button type="primary" size="large" shape="round" onClick={() => form.submit()}>
            {isEditMode ? '保存修改' : '发布文章'}
          </Button>
        </div>
      </header>

          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            onValuesChange={handleValuesChange}
            requiredMark={false}
            className="write-form"
          >
            <Form.Item
              label="标题"
              name="title"
              rules={[
                { required: true, message: '请输入文章标题' },
                { min: 2, max: 80, message: '标题长度需在 2~80 个字符之间' },
              ]}
            >
              <Input size="large" placeholder="起个让人想点开的标题" showCount maxLength={80} />
            </Form.Item>

            <Row gutter={[16, 0]}>
              <Col xs={24} md={10}>
                <Form.Item label="分类" name="category" rules={[{ required: true, message: '请选择文章分类' }]}>
                  <Select
                    size="large"
                    placeholder="选择所属分类"
                    options={allCategories.map((cat) => ({ value: cat, label: cat }))}
                  />
                </Form.Item>
              </Col>

              <Col xs={24} md={14}>
                <Form.Item
                  label="标签"
                  name="tags"
                  extra="可多选；输入新词后回车就能新建，最多 6 个"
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
                    placeholder="选择推荐标签或直接输入"
                    options={tagOptions}
                    tokenSeparators={[',', '，']}
                  />
                </Form.Item>
              </Col>
            </Row>

            <Form.Item
              label={
                <div className="summary-label-row">
                  <span>摘要</span>
                  <button type="button" className="text-link" onClick={handleAutoSummary}>
                    从正文一键提取
                  </button>
                </div>
              }
              name="summary"
              extra="会显示在首页列表和文章开头；留空则从正文自动提取"
              rules={[{ max: 260, message: '摘要不超过 260 字' }]}
            >
              <Input.TextArea rows={2} placeholder="两三句话说清这篇写了什么" showCount maxLength={260} />
            </Form.Item>

            <Form.Item
              label="正文"
              name="content"
              extra="用 Markdown 写，右边实时预览；工具栏会一直跟着你往下走"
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
                <Button size="large" shape="round" onClick={goBack}>
                  取消
                </Button>
                <Button
                  type="primary"
                  size="large"
                  shape="round"
                  htmlType="submit"
                >
                  {isEditMode ? '保存修改' : '确认发布'}
                </Button>
              </Space>
            </div>
          </Form>
    </div>
  );
}
