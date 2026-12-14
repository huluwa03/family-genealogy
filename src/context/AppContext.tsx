import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { FamilyData, StorageConfigInfo, UserAccount } from '../types/genealogy';
import {
  deleteFamilyMd,
  fetchStorageConfig,
  loadFamiliesFromMd,
  loadUsersFromMd,
  saveFamilyToMd,
  saveUsersToMd,
  uploadImageToFamilyDir,
} from '../utils/apiClient';

export type ActiveTab = 'home' | 'tree' | 'admin';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  loading: boolean;
  loadError: string;
  storageConfig: StorageConfigInfo | null;
  users: UserAccount[];
  families: FamilyData[];
  currentUser: UserAccount | null;
  activeFamilyId: string;
  activeFamily: FamilyData | null;
  activeTab: ActiveTab;
  toasts: ToastMessage[];
  setActiveTab: (tab: ActiveTab) => void;
  setActiveFamilyId: (familyId: string) => void;
  login: (username: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  logout: () => void;
  refreshAll: () => Promise<void>;
  saveFamily: (family: FamilyData, successMsg?: string) => Promise<void>;
  createFamily: (family: FamilyData) => Promise<void>;
  removeFamily: (familyId: string) => Promise<void>;
  saveUsers: (users: UserAccount[], successMsg?: string) => Promise<void>;
  uploadFamilyImage: (familyId: string, file: File, baseName?: string) => Promise<string>;
  pushToast: (type: ToastMessage['type'], text: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [storageConfig, setStorageConfig] = useState<StorageConfigInfo | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [families, setFamilies] = useState<FamilyData[]>([]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeFamilyId, setActiveFamilyId] = useState('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [cfg, loadedUsers, loadedFamilies] = await Promise.all([
        fetchStorageConfig(),
        loadUsersFromMd(),
        loadFamiliesFromMd(),
      ]);
      setStorageConfig(cfg);
      setUsers(loadedUsers);
      setFamilies(loadedFamilies);
      setActiveFamilyId((prev) => {
        if (prev && loadedFamilies.some((f) => f.id === prev)) return prev;
        return loadedFamilies[0]?.id || '';
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '加载家族数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const login = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; message?: string }> => {
      const latestUsers = await loadUsersFromMd();
      setUsers(latestUsers);
      const trimmedName = username.trim();
      const matched = latestUsers.find(
        (u) => u.username === trimmedName && u.password === password
      );
      if (!matched) {
        return { ok: false, message: '账号或密码错误，请核对 users.md 中的配置' };
      }

      const latestFamilies = await loadFamiliesFromMd();
      setFamilies(latestFamilies);

      if (matched.role !== 'admin') {
        const targetFamily = latestFamilies.find((f) => f.id === matched.familyId);
        if (!targetFamily) {
          return {
            ok: false,
            message: `未找到账号所属家族（${matched.familyId}）对应的 .md 数据文件`,
          };
        }
        setActiveFamilyId(targetFamily.id);
      } else {
        setActiveFamilyId((prev) =>
          prev && latestFamilies.some((f) => f.id === prev) ? prev : latestFamilies[0]?.id || ''
        );
      }

      setCurrentUser(matched);
      setActiveTab('home');
      pushToast('success', `欢迎回来，${matched.displayName || matched.username}`);
      return { ok: true };
    },
    [pushToast]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setActiveTab('home');
  }, []);

  const saveFamily = useCallback(
    async (family: FamilyData, successMsg = '已保存并写入家族 .md 文件') => {
      await saveFamilyToMd(family);
      const updated = { ...family, updatedAt: new Date().toISOString().slice(0, 10) };
      setFamilies((prev) => prev.map((f) => (f.id === family.id ? updated : f)));
      pushToast('success', successMsg);
    },
    [pushToast]
  );

  const createFamily = useCallback(
    async (family: FamilyData) => {
      await saveFamilyToMd(family);
      setFamilies((prev) => [...prev, family]);
      setActiveFamilyId(family.id);
      pushToast('success', `已创建家族文件 ${family.id}.md`);
    },
    [pushToast]
  );

  const removeFamily = useCallback(
    async (familyId: string) => {
      await deleteFamilyMd(familyId);
      setFamilies((prev) => {
        const next = prev.filter((f) => f.id !== familyId);
        setActiveFamilyId((curr) => (curr === familyId ? next[0]?.id || '' : curr));
        return next;
      });
      pushToast('success', `已删除家族文件 ${familyId}.md`);
    },
    [pushToast]
  );

  const saveUsers = useCallback(
    async (nextUsers: UserAccount[], successMsg = '已更新并写入 users.md') => {
      await saveUsersToMd(nextUsers);
      setUsers(nextUsers);
      pushToast('success', successMsg);
    },
    [pushToast]
  );

  const uploadFamilyImage = useCallback(
    async (familyId: string, file: File, baseName?: string) => {
      const res = await uploadImageToFamilyDir(familyId, file, baseName);
      pushToast('success', `图片已保存至 ${res.path}`);
      return res.path;
    },
    [pushToast]
  );

  const activeFamily = useMemo(() => {
    if (!currentUser) return null;
    if (currentUser.role === 'admin') {
      return families.find((f) => f.id === activeFamilyId) || families[0] || null;
    }
    return families.find((f) => f.id === currentUser.familyId) || null;
  }, [activeFamilyId, currentUser, families]);

  return (
    <AppContext.Provider
      value={{
        loading,
        loadError,
        storageConfig,
        users,
        families,
        currentUser,
        activeFamilyId,
        activeFamily,
        activeTab,
        toasts,
        setActiveTab,
        setActiveFamilyId,
        login,
        logout,
        refreshAll,
        saveFamily,
        createFamily,
        removeFamily,
        saveUsers,
        uploadFamilyImage,
        pushToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
