/**
 * localStorage 安全读写工具，封装 JSON 序列化与异常降级处理
 */

export const STORAGE_KEYS = {
  USERS: 'shiguang_blog_users_v1',
  CURRENT_USER: 'shiguang_blog_current_user_v1',
  POSTS: 'shiguang_blog_posts_v1',
  THEME: 'shiguang_blog_theme_v1',
  SEARCH_HISTORY: 'shiguang_blog_search_history_v1',
  LIKED_POSTS: 'shiguang_blog_liked_posts_v1',
  DRAFT_POST: 'shiguang_blog_draft_post_v1',
  READ_POSTS: 'shiguang_blog_read_posts_v1',
  EDIT_DRAFTS: 'shiguang_blog_edit_drafts_v1',
  SOUND_ENABLED: 'shiguang_blog_sound_v1',
  HIGHLIGHTS: 'shiguang_blog_highlights_v1',
  LAMP: 'shiguang_blog_lamp_v1',
};

export function readStorage(key, fallbackValue) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallbackValue;
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`[storage] 读取 ${key} 失败，已回退至默认值:`, error);
    return fallbackValue;
  }
}

export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn(`[storage] 写入 ${key} 失败:`, error);
    return false;
  }
}

export function removeStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch (error) {
    console.warn(`[storage] 删除 ${key} 失败:`, error);
  }
}
