import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { defaultAboutInfoTemplate, initialUsers } from '../api/mockData';
import { createLetterAvatar } from '../utils/avatar';
import { formatDateTime } from '../utils/highlight';
import { readStorage, removeStorage, STORAGE_KEYS, writeStorage } from '../utils/storage';

const AuthContext = createContext(null);

/**
 * 用户认证与权限管理 Context
 * - 管理 Mock 用户集合与当前登录会话
 * - 使用 localStorage 持久化登录状态与用户资料
 * - 支持普通用户 (user) 与管理员 (admin) 角色权限控制
 */
export function AuthProvider({ children }) {
  const [users, setUsers] = useState(() => {
    const stored = readStorage(STORAGE_KEYS.USERS, null);
    if (Array.isArray(stored) && stored.length > 0) return stored;
    writeStorage(STORAGE_KEYS.USERS, initialUsers);
    return initialUsers;
  });

  const [currentUserId, setCurrentUserId] = useState(() => {
    const saved = readStorage(STORAGE_KEYS.CURRENT_USER, null);
    if (!saved) return null;
    // 兼容存对象或存 ID
    return typeof saved === 'string' ? saved : saved.id || null;
  });

  useEffect(() => {
    writeStorage(STORAGE_KEYS.USERS, users);
  }, [users]);

  const currentUser = useMemo(() => {
    if (!currentUserId) return null;
    return users.find((u) => u.id === currentUserId) || null;
  }, [users, currentUserId]);

  // 同步当前登录态到 localStorage
  useEffect(() => {
    if (currentUser) {
      writeStorage(STORAGE_KEYS.CURRENT_USER, {
        id: currentUser.id,
        username: currentUser.username,
        role: currentUser.role,
        name: currentUser.profile?.name || currentUser.username,
      });
    } else {
      removeStorage(STORAGE_KEYS.CURRENT_USER);
    }
  }, [currentUser]);

  /**
   * 登录校验
   */
  const login = useCallback(
    ({ username, password }) => {
      const cleanName = (username || '').trim();
      const target = users.find(
        (u) => u.username.toLowerCase() === cleanName.toLowerCase()
      );
      if (!target) {
        return { ok: false, message: '该用户名尚未注册，请先注册或使用演示账号登录' };
      }
      if (target.password !== password) {
        return { ok: false, message: '密码不正确，请检查后重试' };
      }
      setCurrentUserId(target.id);
      return { ok: true, user: target };
    },
    [users]
  );

  /**
   * 注册新用户并自动登录
   */
  const register = useCallback(
    ({ username, password, email, nickname }) => {
      const cleanName = (username || '').trim();
      const exists = users.some(
        (u) => u.username.toLowerCase() === cleanName.toLowerCase()
      );
      if (exists) {
        return { ok: false, message: '该用户名已被占用，请更换其他用户名' };
      }

      const displayName = (nickname || '').trim() || cleanName;
      const newUser = {
        id: `user-${Date.now()}`,
        username: cleanName,
        password,
        role: 'user',
        createdAt: formatDateTime(),
        profile: {
          ...defaultAboutInfoTemplate,
          name: displayName,
          avatar: createLetterAvatar(displayName, '#C86428', '#A34B17'),
          email: (email || '').trim() || defaultAboutInfoTemplate.email,
          details: `欢迎来到 ${displayName} 的拾光博客主页！`,
        },
      };

      setUsers((prev) => [...prev, newUser]);
      setCurrentUserId(newUser.id);
      return { ok: true, user: newUser };
    },
    [users]
  );

  /**
   * 退出登录
   */
  const logout = useCallback(() => {
    setCurrentUserId(null);
    removeStorage(STORAGE_KEYS.CURRENT_USER);
  }, []);

  /**
   * 更新当前登录用户的个人资料
   */
  const updateProfile = useCallback(
    (profileUpdates) => {
      if (!currentUserId) return { ok: false, message: '请先登录' };
      setUsers((prev) =>
        prev.map((u) =>
          u.id === currentUserId
            ? {
                ...u,
                profile: {
                  ...defaultAboutInfoTemplate,
                  ...u.profile,
                  ...profileUpdates,
                },
              }
            : u
        )
      );
      return { ok: true };
    },
    [currentUserId]
  );

  /**
   * 角色权限判断：判断当前用户是否可编辑/删除某篇文章
   * - 管理员可管理全站文章
   * - 普通用户仅可管理自己发布的文章（存在 authorId 时严格按主键匹配，防止昵称同名绕过）
   */
  const canManagePost = useCallback(
    (post) => {
      if (!currentUser || !post) return false;
      if (currentUser.role === 'admin') return true;
      if (post.authorId) {
        return post.authorId === currentUser.id;
      }
      return post.author === currentUser.username;
    },
    [currentUser]
  );

  /**
   * 重置用户数据为初始 Mock 状态
   */
  const resetUsers = useCallback(() => {
    setUsers(initialUsers);
    writeStorage(STORAGE_KEYS.USERS, initialUsers);
    if (currentUserId && !initialUsers.some((u) => u.id === currentUserId)) {
      setCurrentUserId(initialUsers[0].id);
    }
  }, [currentUserId]);

  const value = useMemo(
    () => ({
      users,
      currentUser,
      isAuthenticated: Boolean(currentUser),
      isAdmin: currentUser?.role === 'admin',
      login,
      register,
      logout,
      updateProfile,
      canManagePost,
      resetUsers,
    }),
    [
      users,
      currentUser,
      login,
      register,
      logout,
      updateProfile,
      canManagePost,
      resetUsers,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth 必须在 AuthProvider 内部使用');
  }
  return ctx;
}
