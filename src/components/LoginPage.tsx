import React, { useState } from 'react';
import { BookOpen, Lock, ShieldCheck, User, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LoginPage: React.FC = () => {
  const { login, loading, loadError, storageConfig } = useApp();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg('请输入账号和密码');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await login(username, password);
      if (!res.ok) {
        setErrorMsg(res.message || '登录校验失败');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '读取 users.md 校验失败');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setErrorMsg('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#f6efe2] via-[#faf6ef] to-[#efe3cf] px-4 py-10">
      <div className="w-full max-w-md bg-[#fffdf9] border border-[#e3d4be] rounded-2xl shadow-xl overflow-hidden">
        {/* Top heritage header */}
        <div className="bg-gradient-to-r from-[#6f221b] to-[#94362a] px-8 py-7 text-[#fff9ed] relative">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-wide font-heritage">宗亲电子家谱系统</h1>
              <p className="text-xs text-[#f6dec5] mt-0.5">
                Markdown 本地持久化 · 多家族宗谱 · 世系图谱档案
              </p>
            </div>
          </div>
        </div>

        <div className="p-8">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-[#2c221b]">身份权限登录</h2>
            <p className="text-xs text-[#7b6a5b] mt-1">
              系统将实时校验 <code className="px-1.5 py-0.5 rounded bg-[#f4ece0] text-[#7c2d23]">{storageConfig?.usersFile || 'data/users.md'}</code> 中的账号与所属家族权限。
            </p>
          </div>

          {loadError && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-[#4a3b2f] mb-1.5">
                登录账号
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#9a8673] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="请输入用户名（如 admin 或 zhang_wei）"
                  autoComplete="username"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#dfd0ba] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#8c3b2b]/30 focus:border-[#8c3b2b]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#4a3b2f] mb-1.5">
                登录密码
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#9a8673] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入登录密码"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#dfd0ba] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#8c3b2b]/30 focus:border-[#8c3b2b]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || submitting}
              className="w-full py-2.5 rounded-xl bg-[#7c2d23] hover:bg-[#66221a] disabled:opacity-60 text-white font-medium text-sm transition cursor-pointer shadow-sm"
            >
              {submitting ? '正在校验权限...' : '登录进入家谱'}
            </button>
          </form>

          {/* Quick-test credential helpers */}
          <div className="mt-6 pt-5 border-t border-[#efe4d2]">
            <div className="flex items-center gap-1.5 text-xs text-[#7b6a5b] mb-2.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8c3b2b]" />
              <span>预设验证账号（均来自 data/users.md，点击快捷填充）：</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => quickFill('admin', 'admin@123')}
                className="px-2.5 py-1 text-xs rounded-lg bg-[#f6ece0] hover:bg-[#ecdac6] text-[#6f221b] border border-[#e3cdb4] transition cursor-pointer"
              >
                管理员 admin
              </button>
              <button
                type="button"
                onClick={() => quickFill('zhang_wei', '123456')}
                className="px-2.5 py-1 text-xs rounded-lg bg-[#f6f1e8] hover:bg-[#ebe1d2] text-[#4a3b2f] border border-[#e3d6c4] transition cursor-pointer"
              >
                张氏成员 zhang_wei
              </button>
              <button
                type="button"
                onClick={() => quickFill('li_ming', '123456')}
                className="px-2.5 py-1 text-xs rounded-lg bg-[#f6f1e8] hover:bg-[#ebe1d2] text-[#4a3b2f] border border-[#e3d6c4] transition cursor-pointer"
              >
                李氏成员 li_ming
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
