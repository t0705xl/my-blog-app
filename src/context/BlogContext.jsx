import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CATEGORIES, initialPosts } from '../api/mockData';
import { formatDateTime, stripMarkdown } from '../utils/highlight';
import { readStorage, removeStorage, STORAGE_KEYS, writeStorage } from '../utils/storage';

const BlogContext = createContext(null);

/**
 * 文章数据管理 Context
 * - 提供文章增删改查（CRUD）、阅读量统计、点赞与重置演示数据能力
 * - 自动同步持久化到 localStorage
 */
export function BlogProvider({ children }) {
  const [posts, setPosts] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.POSTS, null);
    // 仅在首次访问（无缓存）时灌入初始演示数据；允许用户清空列表后刷新保持空状态
    if (Array.isArray(stored)) return stored;
    writeStorage(STORAGE_KEYS.POSTS, initialPosts);
    return initialPosts;
  });

  const [likedPostIds, setLikedPostIds] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.LIKED_POSTS, []);
    return Array.isArray(stored) ? stored : [];
  });

  // 读到文末的文章，归档图上亮一盏灯
  const [readPostIds, setReadPostIds] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.READ_POSTS, []);
    return Array.isArray(stored) ? stored : [];
  });

  // 纸书级划词摘录收藏
  const [highlights, setHighlights] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.HIGHLIGHTS, []);
    return Array.isArray(stored) ? stored : [];
  });

  useEffect(() => {
    writeStorage(STORAGE_KEYS.READ_POSTS, readPostIds);
  }, [readPostIds]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.HIGHLIGHTS, highlights);
  }, [highlights]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.POSTS, posts);
  }, [posts]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.LIKED_POSTS, likedPostIds);
  }, [likedPostIds]);

  const getPostById = useCallback(
    (id) => posts.find((post) => String(post.id) === String(id)) || null,
    [posts]
  );

  /**
   * 发布新文章
   */
  const createPost = useCallback(({ title, summary, content, category, tags, author, authorId }) => {
    const autoSummary =
      (summary || '').trim() || `${stripMarkdown(content).slice(0, 120)}...`;
    const newPost = {
      id: String(Date.now()),
      title: title.trim(),
      summary: autoSummary,
      content,
      category: category || CATEGORIES[0],
      tags: Array.isArray(tags) && tags.length > 0 ? tags : ['随笔'],
      author: author || '匿名作者',
      authorId: authorId || '',
      date: formatDateTime(),
      updatedAt: null,
      views: 1,
      likes: 0,
    };
    setPosts((prev) => [newPost, ...prev]);
    removeStorage(STORAGE_KEYS.DRAFT_POST);
    return newPost;
  }, []);

  /**
   * 编辑更新文章
   */
  const updatePost = useCallback(
    (id, updates) => {
      const target = posts.find((post) => String(post.id) === String(id));
      if (!target) return null;
      const nextSummary =
        (updates.summary || '').trim() ||
        `${stripMarkdown(updates.content ?? target.content).slice(0, 120)}...`;
      const updatedItem = {
        ...target,
        ...updates,
        title: (updates.title ?? target.title).trim(),
        summary: nextSummary,
        updatedAt: formatDateTime(),
      };
      setPosts((prev) =>
        prev.map((post) => (String(post.id) === String(id) ? updatedItem : post))
      );
      return updatedItem;
    },
    [posts]
  );

  /**
   * 删除文章
   */
  const deletePost = useCallback((id) => {
    setPosts((prev) => prev.filter((post) => String(post.id) !== String(id)));
    setLikedPostIds((prev) => prev.filter((likedId) => String(likedId) !== String(id)));
    setReadPostIds((prev) => prev.filter((readId) => String(readId) !== String(id)));
  }, []);

  /** 划词摘录收藏（去重后置顶） */
  const addHighlight = useCallback(({ postId, postTitle, author, date, text }) => {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const item = {
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      postId: String(postId),
      postTitle,
      author,
      date,
      text: clean,
      createdAt: formatDateTime(),
    };
    setHighlights((prev) => {
      const dup = prev.some((h) => h.postId === item.postId && h.text === clean);
      return dup ? prev : [item, ...prev];
    });
    return item;
  }, []);

  /** 删除单条划词摘录 */
  const removeHighlight = useCallback((id) => {
    setHighlights((prev) => prev.filter((h) => h.id !== id));
  }, []);

  /**
   * 标记一篇文章已经读完
   */
  const markRead = useCallback((id) => {
    const strId = String(id);
    setReadPostIds((prev) => (prev.includes(strId) ? prev : [...prev, strId]));
  }, []);

  /**
   * 记录文章浏览量 +1
   */
  const incrementViews = useCallback((id) => {
    setPosts((prev) =>
      prev.map((post) =>
        String(post.id) === String(id)
          ? { ...post, views: (post.views || 0) + 1 }
          : post
      )
    );
  }, []);

  /**
   * 切换点赞状态
   */
  const toggleLike = useCallback(
    (id) => {
      const strId = String(id);
      const alreadyLiked = likedPostIds.includes(strId);
      setLikedPostIds((prev) =>
        alreadyLiked ? prev.filter((item) => item !== strId) : [...prev, strId]
      );
      setPosts((prev) =>
        prev.map((post) => {
          if (String(post.id) !== strId) return post;
          const nextLikes = Math.max(0, (post.likes || 0) + (alreadyLiked ? -1 : 1));
          return { ...post, likes: nextLikes };
        })
      );
      return !alreadyLiked;
    },
    [likedPostIds]
  );

  /**
   * 当用户更新昵称时，同步更新该用户已发布文章的作者显示名
   */
  const syncAuthorName = useCallback((authorId, newDisplayName) => {
    if (!authorId || !newDisplayName) return;
    setPosts((prev) =>
      prev.map((post) =>
        post.authorId === authorId ? { ...post, author: newDisplayName } : post
      )
    );
  }, []);

  /**
   * 重置所有文章与点赞为初始演示数据
   */
  const resetPosts = useCallback(() => {
    setPosts(initialPosts);
    setLikedPostIds([]);
    setReadPostIds([]);
    writeStorage(STORAGE_KEYS.POSTS, initialPosts);
    writeStorage(STORAGE_KEYS.LIKED_POSTS, []);
    removeStorage(STORAGE_KEYS.DRAFT_POST);
    removeStorage(STORAGE_KEYS.EDIT_DRAFTS);
  }, []);

  /**
   * 动态聚合全部已使用的分类与标签
   */
  const allCategories = useMemo(() => {
    const set = new Set(CATEGORIES);
    posts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [posts]);

  const allTags = useMemo(() => {
    const map = new Map();
    posts.forEach((p) => {
      (p.tags || []).forEach((tag) => {
        map.set(tag, (map.get(tag) || 0) + 1);
      });
    });
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [posts]);

  const value = useMemo(
    () => ({
      posts,
      likedPostIds,
      readPostIds,
      highlights,
      allCategories,
      allTags,
      getPostById,
      createPost,
      updatePost,
      deletePost,
      incrementViews,
      toggleLike,
      markRead,
      addHighlight,
      removeHighlight,
      syncAuthorName,
      resetPosts,
    }),
    [
      posts,
      likedPostIds,
      readPostIds,
      highlights,
      allCategories,
      allTags,
      getPostById,
      createPost,
      updatePost,
      deletePost,
      incrementViews,
      toggleLike,
      markRead,
      addHighlight,
      removeHighlight,
      syncAuthorName,
      resetPosts,
    ]
  );

  return <BlogContext.Provider value={value}>{children}</BlogContext.Provider>;
}

export function useBlog() {
  const ctx = useContext(BlogContext);
  if (!ctx) {
    throw new Error('useBlog 必须在 BlogProvider 内部使用');
  }
  return ctx;
}
