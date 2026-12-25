import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { App as AntdApp, Button, Modal } from 'antd';
import { CopyOutlined, DownloadOutlined, HighlightOutlined, PictureOutlined } from '@ant-design/icons';
import { useBlog } from '../../context/BlogContext';
import { useTheme } from '../../context/ThemeContext';
import { downloadDataUrl, renderQuoteCard } from '../../utils/quoteCard';
import { playClick } from '../../utils/sound';
import { shortName } from '../../utils/time';
import './index.css';

/**
 * 纸书级划词浮条 + 离屏 2x Canvas「拾光书摘卡」生成器
 * - 在文章正文内选中 4~260 字，浮现极简液态玻璃操作条
 * - 支持划词摘录收藏（持久化于 localStorage）、生成高清书摘 PNG、复制规范引用
 */
export default function SelectionPopover({ containerRef, post }) {
  const { message } = AntdApp.useApp();
  const { isDark } = useTheme();
  const { addHighlight } = useBlog();

  const [selection, setSelection] = useState(null);
  const [cardQuote, setCardQuote] = useState('');
  const [cardDarkOverride, setCardDarkOverride] = useState(null);
  const cardDark = cardDarkOverride ?? isDark;

  useEffect(() => {
    const checkSelection = () => {
      const container = containerRef?.current;
      if (!container) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelection(null);
        return;
      }
      const range = sel.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setSelection(null);
        return;
      }
      // 避免在代码块里误触书摘
      const anchorEl = range.commonAncestorContainer.nodeType === 1
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;
      if (anchorEl?.closest('.md-code-block')) {
        setSelection(null);
        return;
      }

      const text = sel.toString().replace(/\s+/g, ' ').trim();
      if (text.length < 4 || text.length > 260) {
        setSelection(null);
        return;
      }

      const rect = range.getBoundingClientRect();
      if (!rect.width && !rect.height) {
        setSelection(null);
        return;
      }

      setSelection({
        text,
        x: Math.max(150, Math.min(window.innerWidth - 150, rect.left + rect.width / 2)),
        y: Math.max(84, rect.top - 12),
      });
    };

    const onPointerUp = () => setTimeout(checkSelection, 10);
    const onScroll = () => setSelection(null);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelection(null);
    };

    document.addEventListener('pointerup', onPointerUp);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [containerRef]);

  const cardDataUrl = useMemo(() => {
    if (!cardQuote || !post) return '';
    return renderQuoteCard({
      quote: cardQuote,
      title: post.title,
      author: post.author,
      date: post.date,
      dark: cardDark,
    });
  }, [cardQuote, post, cardDark]);

  const clearSelection = () => {
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  };

  const handleSaveHighlight = () => {
    if (!selection || !post) return;
    addHighlight({
      postId: post.id,
      postTitle: post.title,
      author: post.author,
      date: post.date,
      text: selection.text,
    });
    playClick();
    message.success('已收藏到「我的摘录」');
    clearSelection();
  };

  const handleOpenCard = () => {
    if (!selection) return;
    playClick();
    setCardQuote(selection.text);
    clearSelection();
  };

  const handleCopyCitation = async () => {
    if (!selection || !post) return;
    const citation = `「${selection.text}」\n—— 《${post.title}》，${shortName(post.author)}`;
    try {
      await navigator.clipboard.writeText(citation);
      playClick();
      message.success('已复制规范引用');
    } catch {
      message.info('未能自动复制');
    }
    clearSelection();
  };

  return (
    <>
      {selection &&
        createPortal(
          <div
            className="sel-popover frost"
            style={{ left: selection.x, top: selection.y }}
            role="toolbar"
            aria-label="划词操作"
            onMouseDown={(e) => e.preventDefault()}
          >
            <button type="button" onClick={handleSaveHighlight}>
              <HighlightOutlined />
              <span>摘录</span>
            </button>
            <i className="sel-sep" aria-hidden="true" />
            <button type="button" onClick={handleOpenCard}>
              <PictureOutlined />
              <span>书摘卡</span>
            </button>
            <i className="sel-sep" aria-hidden="true" />
            <button type="button" onClick={handleCopyCitation}>
              <CopyOutlined />
              <span>引用</span>
            </button>
          </div>,
          document.body
        )}

      <Modal
        open={Boolean(cardQuote)}
        onCancel={() => {
          setCardQuote('');
          setCardDarkOverride(null);
        }}
        title="拾光书摘卡（2x 高清离屏排版）"
        width={480}
        footer={[
          <Button key="style" onClick={() => setCardDarkOverride(!cardDark)}>
            切换为{cardDark ? '宣纸浅色' : '石墨深色'}
          </Button>,
          <Button
            key="download"
            type="primary"
            icon={<DownloadOutlined />}
            onClick={() => {
              if (!cardDataUrl) return;
              playClick();
              downloadDataUrl(cardDataUrl, `拾光书摘-${(post?.title || 'note').slice(0, 16)}.png`);
              message.success('高清书摘卡已保存');
            }}
          >
            保存 PNG
          </Button>,
        ]}
      >
        {cardDataUrl && (
          <div className="quote-card-preview">
            <img src={cardDataUrl} alt="拾光书摘卡预览" />
          </div>
        )}
      </Modal>
    </>
  );
}
