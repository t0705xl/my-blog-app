import { useEffect, useRef, useState } from 'react';
import { App as AntdApp, Button, Divider, Input, Segmented, Tooltip } from 'antd';
import {
  BoldOutlined,
  CheckSquareOutlined,
  CodeOutlined,
  ColumnWidthOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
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
import { playClick } from '../../utils/sound';
import './index.css';

/** 使用 Canvas 将拖入或粘贴的本地图片压缩为轻量 WebP（最大宽 1200px） */
function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('解析图片失败'));
      img.onload = () => {
        const maxW = 1200;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const webp = canvas.toDataURL('image/webp', 0.82);
        resolve(webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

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
  placeholder = '用 Markdown 写正文，也可以用上面的按钮插入格式',
}) {
  const { message } = AntdApp.useApp();
  const textAreaRef = useRef(null);
  const previewPaneRef = useRef(null);
  const syncLockRef = useRef(null);
  const [viewMode, setViewMode] = useState('split');
  const [zenMode, setZenMode] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // Esc 退出禅模式，同时锁定页面滚动
  useEffect(() => {
    if (!zenMode) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setZenMode(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [zenMode]);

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

  /** 插入拖拽或粘贴的本地图片（自动压缩为 WebP DataURL） */
  const handleImageFile = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const alt = file.name ? file.name.replace(/\.[^.]+$/, '') : '插图';
      applySyntax({
        prefix: `![${alt}](${dataUrl}`,
        suffix: ')',
        placeholderText: '',
        block: true,
      });
      playClick();
      message.success('图片已压缩为 WebP 并插入正文');
    } catch {
      message.error('图片处理失败，请重试');
    }
  };

  /** 分栏模式编辑区 ↔ 预览区双向比例同步滚动 */
  const syncScroll = (source) => {
    if (viewMode !== 'split') return;
    if (syncLockRef.current && syncLockRef.current !== source) return;
    const editorEl = textAreaRef.current?.resizableTextArea?.textArea;
    const previewEl = previewPaneRef.current;
    if (!editorEl || !previewEl) return;

    syncLockRef.current = source;
    if (source === 'editor') {
      const maxE = Math.max(1, editorEl.scrollHeight - editorEl.clientHeight);
      const ratio = editorEl.scrollTop / maxE;
      previewEl.scrollTop = ratio * Math.max(0, previewEl.scrollHeight - previewEl.clientHeight);
    } else {
      const maxP = Math.max(1, previewEl.scrollHeight - previewEl.clientHeight);
      const ratio = previewEl.scrollTop / maxP;
      editorEl.scrollTop = ratio * Math.max(0, editorEl.scrollHeight - editorEl.clientHeight);
    }
    requestAnimationFrame(() => {
      syncLockRef.current = null;
    });
  };

  const plainLength = stripMarkdown(value).length;
  const readingMinutes = estimateReadingTime(value);

  return (
    <div
      className={`md-editor-shell ${zenMode ? 'is-zen' : ''} ${dragOver ? 'is-drag-over' : ''}`}
      onDragOver={(e) => {
        if ([...(e.dataTransfer?.items || [])].some((i) => i.type.startsWith('image/'))) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false);
      }}
      onDrop={(e) => {
        setDragOver(false);
        const imgFile = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/'));
        if (imgFile) {
          e.preventDefault();
          handleImageFile(imgFile);
        }
      }}
    >
      {/* 吸顶的液态玻璃工具栏：滚动长文时一直贴在导航下方 */}
      <LiquidGlass className="md-editor-toolbar">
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
          <Tooltip title={zenMode ? '退出专注禅模式 (Esc)' : '进入专注禅模式'}>
            <Button
              type="text"
              size="small"
              className="md-zen-btn"
              icon={zenMode ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
              onClick={() => {
                playClick();
                setZenMode((v) => !v);
              }}
              aria-label={zenMode ? '退出专注禅模式' : '进入专注禅模式'}
            >
              {zenMode ? '退出禅模式' : '禅模式'}
            </Button>
          </Tooltip>
        </div>
      </LiquidGlass>

      {dragOver && <div className="md-drop-hint">松手自动压缩为 WebP 并插入正文</div>}

      <div className={`md-editor-body mode-${viewMode}`}>
        {viewMode !== 'preview' && (
          <div className="md-editor-pane md-input-pane">
            <TextArea
              ref={textAreaRef}
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              onScroll={() => syncScroll('editor')}
              onPaste={(e) => {
                const imgFile = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
                if (imgFile) {
                  e.preventDefault();
                  handleImageFile(imgFile);
                }
              }}
              placeholder={placeholder}
              variant="borderless"
              className="md-textarea"
              autoSize={zenMode ? false : { minRows: 16, maxRows: 28 }}
            />
          </div>
        )}

        {viewMode !== 'edit' && (
          <div
            ref={previewPaneRef}
            className="md-editor-pane md-preview-pane"
            onScroll={() => syncScroll('preview')}
          >
            <div className="md-preview-badge">实时预览</div>
            <MarkdownRenderer content={value} />
          </div>
        )}
      </div>

      <div className="md-editor-statusbar">
        <span className="md-status-group">
          <span>{plainLength} 字</span>
          <span>约 {readingMinutes} 分钟读完</span>
        </span>
        <span>支持 GFM 表格、莫兰迪代码高亮与拖入图片自动压缩{zenMode ? ' · 按 Esc 退出禅模式' : ''}</span>
      </div>
    </div>
  );
}
