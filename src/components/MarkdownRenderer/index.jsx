import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Button } from 'antd';
import { createHeadingIds } from '../../utils/highlight';
import { playClick } from '../../utils/sound';
import { tokenizeCode } from '../../utils/syntaxHighlight';
import './index.css';

/** 取出 Markdown 语法树节点里的纯文本 */
function textOf(node) {
  if (typeof node.value === 'string') return node.value;
  return (node.children || []).map(textOf).join('');
}

/** remark 插件：按出现顺序给二、三级标题加锚点，和目录用同一套规则，同名标题也不会撞 */
function remarkHeadingIds() {
  return (tree) => {
    const nextId = createHeadingIds();
    tree.children.forEach((node) => {
      if (node.type !== 'heading' || node.depth < 2 || node.depth > 3) return;
      node.data = { ...node.data, hProperties: { id: nextId(node.depth, textOf(node)) } };
    });
  };
}

/** 定制代码块渲染器：自研零依赖莫兰迪语法高亮、精准行号与一键复制反馈 */
function CodeBlock({ className, children }) {
  const [copied, setCopied] = useState(false);
  const match = /language-([\w-]+)/.exec(className || '');
  const lang = match ? match[1] : 'code';
  const codeText = String(children).replace(/\n$/, '');
  const lines = useMemo(() => tokenizeCode(codeText, lang), [codeText, lang]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      playClick();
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
        <Button type="text" size="small" onClick={handleCopy} className="md-code-copy-btn">
          {copied ? '已复制' : '复制'}
        </Button>
      </div>
      <pre className="md-code-pre">
        <code className={className}>
          {lines.map((tokens, lineIdx) => (
            <span key={lineIdx} className="md-code-line">
              <span className="md-code-ln num" aria-hidden="true">
                {lineIdx + 1}
              </span>
              <span className="md-code-src">
                {tokens.length === 0
                  ? '\n'
                  : tokens.map((tok, tokIdx) =>
                      tok.type === 'plain' ? (
                        tok.text
                      ) : (
                        <span key={tokIdx} className={`tok-${tok.type}`}>
                          {tok.text}
                        </span>
                      )
                    )}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}

// 映射 react-markdown 节点：外链安全新开页、带说明的图片、表格包裹横向滚动容器
const MARKDOWN_COMPONENTS = {
  // ![说明](地址 "图注")：有图注就写在图下面
  img({ src, alt, title }) {
    return (
      <>
        <img src={src} alt={alt || ''} loading="lazy" />
        {title && <span className="md-caption">{title}</span>}
      </>
    );
  },
  a({ href, children, node: _node, ...props }) {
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
  code({ className: codeClass, children, node: _node, ...props }) {
    return (
      <code className={`md-inline-code ${codeClass || ''}`} {...props}>
        {children}
      </code>
    );
  },
  table({ children, node: _node, ...props }) {
    return (
      <div className="md-table-scroll">
        <table {...props}>{children}</table>
      </div>
    );
  },
};

const REMARK_PLUGINS = [remarkGfm, remarkHeadingIds];

/**
 * Markdown 富格式渲染组件（基于 react-markdown + remark-gfm）
 * 支持 GFM 表格、任务列表、代码块一键复制、标题锚点定位及亮暗双主题适配
 */
export default function MarkdownRenderer({ content = '', className = '' }) {
  return (
    <div className={`markdown-body ${className}`}>
      <ReactMarkdown remarkPlugins={REMARK_PLUGINS} components={MARKDOWN_COMPONENTS}>
        {content || '*暂无正文内容*'}
      </ReactMarkdown>
    </div>
  );
}
