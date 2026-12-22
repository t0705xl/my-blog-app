import { flushSync } from 'react-dom';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/** 返回上一页；如果是直接打开的链接（站内没有上一页），就回首页，不离开网站 */
export function useGoBack() {
  const navigate = useNavigate();
  return useCallback(() => {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  }, [navigate]);
}

/** 提前加载文章页，点开时不用等 */
export const loadPostDetail = () => import('../pages/PostDetail');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * 打开文章。传入列表里的封面元素时，封面会从原来的位置连续移动到文章页头；
 * 浏览器不支持 View Transitions 或系统要求减少动态效果时直接跳转。
 */
export function useOpenPost() {
  const navigate = useNavigate();
  return useCallback(
    async (id, cover = null) => {
      const to = `/post/${id}`;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!cover || !document.startViewTransition || calm) {
        navigate(to);
        return;
      }
      await loadPostDetail().catch(() => {});
      const root = document.documentElement;
      root.classList.add('view-moving');
      cover.style.viewTransitionName = 'cover';
      const transition = document.startViewTransition(async () => {
        flushSync(() => navigate(to));
        let art = null;
        for (let i = 0; i < 25 && !art; i += 1) {
          art = document.querySelector(`[data-article="${CSS.escape(String(id))}"] .slide-art`);
          if (!art) await wait(12);
        }
        cover.style.viewTransitionName = '';
        window.scrollTo({ top: 0, behavior: 'instant' });
        if (art) {
          art.style.viewTransitionName = 'cover';
          setTimeout(() => {
            art.style.viewTransitionName = '';
          }, 700);
        }
      });
      transition.finished.catch(() => {}).finally(() => root.classList.remove('view-moving'));
    },
    [navigate]
  );
}
