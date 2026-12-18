import { useRef, useState } from 'react';
import { Button, Divider, Input, Segmented, Tooltip } from 'antd';
import {
  BoldOutlined,
  CheckSquareOutlined,
  CodeOutlined,
  ColumnWidthOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  ItalicOutlined,
  LinkOutlined,
  MinusOutlined,
  OrderedListOutlined,
  StrikethroughOutlined,
  TableOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import LiquidGlass from '../LiquidGlass';
import MarkdownRenderer from '../MarkdownRenderer';
import { estimateReadingTime, stripMarkdown } from '../../utils/highlight';
import './index.css';

const { TextArea } = Input;

const SAMPLE_TEMPLATE = `## 文章背景

在这里介绍你的写作背景或要解决的核心问题，可以使用 **加粗重点**、*斜体强调* 或 \`行内代码\`。

### 核心要点

- 要点一：清晰拆分步骤与模块
- 要点二：附上关键代码示例
- [x] 已完成本地验证与自测

> 提示：可以在这里补充注意事项、最佳实践或参考资料。

\`\`\`javascript
// 示例代码块
function greet(name) {
  return \`Hello, \${name}! 欢迎来到拾光博客\`;
}
console.log(greet('React 19'));
\`\`\`

| 特性 | 说明 | 状态 |
| --- | --- | --- |
| 分栏预览 | 实时渲染 GFM 富格式排版 | 已支持 |
| 暗色主题 | 随全局主题无缝切换 | 已支持 |
`;

const TOOLBAR_ITEMS = [
  {
    key: 'h2',
    label: 'H2',
    title: '二级标题 (## )',
    syntax: { prefix: '## ', placeholderText: '二级标题', block: true },
  },
  {
    key: 'h3',
    label: 'H3',
    title: '三级标题 (### )',
    syntax: { prefix: '### ', placeholderText: '三级标题', block: true },
  },
  {
    key: 'bold',
    icon: <BoldOutlined />,
    title: '加粗 (**文字**)',
    syntax: { prefix: '**', suffix: '**', placeholderText: '加粗文字' },
  },
  {
    key: 'italic',
    icon: <ItalicOutlined />,
    title: '斜体 (*文字*)',
    syntax: { prefix: '*', suffix: '*', placeholderText: '斜体文字' },
  },
  {
    key: 'strike',
    icon: <StrikethroughOutlined />,
    title: '删除线 (~~文字~~)',
    syntax: { prefix: '~~', suffix: '~~', placeholderText: '删除内容' },
  },
  {
    key: 'ul',
    icon: <UnorderedListOutlined />,
    title: '无序列表 (- )',
    syntax: { prefix: '- ', placeholderText: '列表项内容', block: true },
  },
  {
    key: 'ol',
    icon: <OrderedListOutlined />,
    title: '有序列表 (1. )',
    syntax: { prefix: '1. ', placeholderText: '第一项内容', block: true },
  },
  {
    key: 'task',
    icon: <CheckSquareOutlined />,
    title: '任务清单 (- [x] )',
    syntax: { prefix: '- [x] ', placeholderText: '已完成任务', block: true },
  },
  {
    key: 'quote',
    label: '“ ”',
    title: '引用块 (> )',
    syntax: { prefix: '> ', placeholderText: '输入引用或提示内容', block: true },
  },
  {
    key: 'inline-code',
    label: '</>',
    title: '行内代码 (`code`)',
    syntax: { prefix: '`', suffix: '`', placeholderText: 'code' },
  },
  {
    key: 'code-block',
    icon: <CodeOutlined />,
    title: '代码块 (```)',
    syntax: {
      prefix: '```javascript\n',
      suffix: '\n```',
      placeholderText: '// 在此输入代码',
      block: true,
    },
  },
  {
    key: 'link',
    icon: <LinkOutlined />,
    title: '插入超链接',
    syntax: {
      prefix: '[',
      suffix: '](https://example.com)',
      placeholderText: '链接描述',
    },
  },
  {
    key: 'table',
    icon: <TableOutlined />,
    title: '插入 Markdown 表格',
    syntax: {
      prefix: '| 列标题一 | 列标题二 |\n| --- | --- |\n| ',
      suffix: ' | 示例内容 |',
      placeholderText: '示例数据',
      block: true,
    },
  },
  {
    key: 'hr',
    icon: <MinusOutlined />,
    title: '分割线 (---)',
    syntax: { prefix: '---\n', placeholderText: '', block: true },
  },
];

/**
 * 基于 Ant Design TextArea + react-markdown (remark-gfm) 的分栏实时预览 Markdown 编辑器
 * 完全兼容 React 19，提供快捷格式工具栏、编辑/分栏/预览三模式切换及实时字数统计
 */
export default function MarkdownEditor({
  value = '',
  onChange,
  placeholder = '在这里使用 Markdown 撰写正文，支持上方工具栏快捷插入格式...',
}) {
  const textAreaRef = useRef(null);
  const [viewMode, setViewMode] = useState('split');

  /** 在光标位置或选区两端插入对应的 Markdown 语法，并自动恢复焦点与选中范围 */
  const applySyntax = ({ prefix = '', suffix = '', placeholderText = '', block = false }) => {
    const current = value || '';
    const el = textAreaRef.current?.resizableTextArea?.textArea || null;

    if (!el) {
      const addition = `${block && current ? '\n\n' : ''}${prefix}${placeholderText}${suffix}`;
      onChange?.(`${current}${addition}`);
      return;
    }

    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholderText;
    const needLeadingBreak = block && start > 0 && current[start - 1] !== '\n' ? '\n\n' : '';
    const inserted = `${needLeadingBreak}${prefix}${selected}${suffix}`;
    const nextValue = `${current.slice(0, start)}${inserted}${current.slice(end)}`;

    onChange?.(nextValue);

    const nextSelectionStart = start + needLeadingBreak.length + prefix.length;
    const nextSelectionEnd = nextSelectionStart + selected.length;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextSelectionStart, nextSelectionEnd);
    });
  };

  const plainLength = stripMarkdown(value).length;
  const readingMinutes = estimateReadingTime(value);

  return (
    <div className="md-editor-shell">
      {/* 吸顶的液态玻璃工具栏：滚动长文时一直贴在导航下方 */}
      <LiquidGlass className="md-editor-toolbar" bezel={14} scale={24} blur={6}>
        <div className="md-toolbar-left">
          {TOOLBAR_ITEMS.map((btn) => (
            <Tooltip key={btn.key} title={btn.title}>
              <Button
                type="text"
                size="small"
                icon={btn.icon}
                onClick={() => applySyntax(btn.syntax)}
                className="md-tool-btn"
              >
                {btn.label}
              </Button>
            </Tooltip>
          ))}

          <Divider orientation="vertical" style={{ margin: '0 4px' }} />

          <Tooltip title="快速插入一篇排版完整的 Markdown 示例模板">
            <Button
              type="text"
              size="small"
              icon={<FileTextOutlined />}
              onClick={() => onChange?.(value ? `${value}\n\n${SAMPLE_TEMPLATE}` : SAMPLE_TEMPLATE)}
              className="md-template-btn"
            >
              插入模板
            </Button>
          </Tooltip>
        </div>

        <div className="md-toolbar-right">
          <Segmented
            size="small"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'edit', icon: <EditOutlined />, label: '编辑' },
              { value: 'split', icon: <ColumnWidthOutlined />, label: '分栏' },
              { value: 'preview', icon: <EyeOutlined />, label: '预览' },
            ]}
          />
        </div>
      </LiquidGlass>

      <div className={`md-editor-body mode-${viewMode}`}>
        {viewMode !== 'preview' && (
          <div className="md-editor-pane md-input-pane">
            <TextArea
              ref={textAreaRef}
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              placeholder={placeholder}
              variant="borderless"
              className="md-textarea"
              autoSize={{ minRows: 16, maxRows: 28 }}
            />
          </div>
        )}

        {viewMode !== 'edit' && (
          <div className="md-editor-pane md-preview-pane">
            <div className="md-preview-badge">预览</div>
            <MarkdownRenderer content={value} />
          </div>
        )}
      </div>

      <div className="md-editor-statusbar">
        <span className="md-status-group">
          <span>字数 {plainLength}</span>
          <span>约 {readingMinutes} 分钟读完</span>
        </span>
        <span>支持 GFM 表格、代码块、任务列表</span>
      </div>
    </div>
  );
}
