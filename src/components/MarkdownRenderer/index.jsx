import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Button, Tooltip } from 'antd';
import { CheckOutlined, CopyOutlined } from '@ant-design/icons';
import { buildHeadingId } from '../../utils/highlight';
import './index.css';

/** 递归提取 React 子节点中的纯文本，用于生成与 TOC 一致的标题锚点 ID */
function extractTextFromChildren(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromChildren).join('');
  if (node && typeof node === 'object' && node.props) {
    return extractTextFromChildren(node.props.children);
  }
  return '';
}

/** 定制代码块渲染器：统一深色代码区、展示语言标识并提供一键复制反馈 */
function CodeBlock({ className, children }) {
  const [copied, setCopied] = useState(false);
  const match = /language-([\w-]+)/.exec(className || '');
  const lang = match ? match[1] : 'code';
  const codeText = String(children).replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span className="md-code-lang">{lang}</span>
        <Tooltip title={copied ? '已复制' : '复制代码'}>
          <Button
            type="text"
            size="small"
            icon={copied ? <CheckOutlined /> : <CopyOutlined />}
            onClick={handleCopy}
            className="md-code-copy-btn"
          >
            {copied ? '已复制' : '复制'}
          </Button>
        </Tooltip>
      </div>
      <pre className="md-code-pre">
        <code className={className}>{codeText}</code>
      </pre>
    </div>
  );
}

// 映射 react-markdown 节点：为 h2/h3 注入目录锚点、外链安全新开页、表格包裹横向滚动容器
const MARKDOWN_COMPONENTS = {
  h2({ children, ...props }) {
    const id = buildHeadingId(2, extractTextFromChildren(children));
    return (
      <h2 id={id} {...props}>
        {children}
      </h2>
    );
  },
  h3({ children, ...props }) {
    const id = buildHeadingId(3, extractTextFromChildren(children));
    return (
      <h3 id={id} {...props}>
        {children}
      </h3>
    );
  },
  a({ href, children, ...props }) {
    const isExternal = href && /^https?:\/\//i.test(href);
    return (
      <a
        href={href}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noreferrer noopener' : undefined}
        {...props}
      >
        {children}
      </a>
    );
  },
  pre({ children }) {
    const codeChild = children?.props;
    if (codeChild && typeof codeChild.children !== 'undefined') {
      return <CodeBlock className={codeChild.className}>{codeChild.children}</CodeBlock>;
    }
    return <pre>{children}</pre>;
  },
  code({ className: codeClass, children, ...props }) {
    return (
      <code className={`md-inline-code ${codeClass || ''}`} {...props}>
        {children}
      </code>
    );
  },
  table({ children, ...props }) {
    return (
      <div className="md-table-scroll">
        <table {...props}>{children}</table>
      </div>
    );
  },
};

/**
 * Markdown 富格式渲染组件（基于 react-markdown + remark-gfm）
 * 支持 GFM 表格、任务列表、代码块一键复制、标题锚点定位及亮暗双主题适配
 */
export default function MarkdownRenderer({ content = '', className = '' }) {
  return (
    <div className={`markdown-body ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
        {content || '*暂无正文内容*'}
      </ReactMarkdown>
    </div>
  );
}
