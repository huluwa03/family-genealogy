import React from 'react';
import { BookOpen, Home, Network, Settings, LogOut, Shield, Users } from 'lucide-react';
import { useApp, type ActiveTab } from '../context/AppContext';

export const TopNav: React.FC = () => {
  const {
    currentUser,
    activeFamily,
    families,
    activeFamilyId,
    setActiveFamilyId,
    activeTab,
    setActiveTab,
    logout,
  } = useApp();

  if (!currentUser) return null;

  const isAdmin = currentUser.role === 'admin';

  const navItems: { key: ActiveTab; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
    { key: 'home', label: '家族首页（公告）', icon: <Home className="w-4 h-4" /> },
    { key: 'tree', label: '家谱关系图', icon: <Network className="w-4 h-4" /> },
    { key: 'admin', label: '家族与系统管理', icon: <Settings className="w-4 h-4" />, adminOnly: true },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#fffdf9]/95 backdrop-blur border-b border-[#e5d7c3] shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Brand + Active Family */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#7c2d23] text-[#fff9ed] flex items-center justify-center shrink-0 shadow-xs">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-base sm:text-lg text-[#2c221b] truncate font-heritage">
                {activeFamily?.name || '宗亲电子家谱'}
              </span>
              {activeFamily?.ancestralHall && (
                <span className="hidden md:inline-block px-2 py-0.5 text-xs rounded-full bg-[#f5eadc] text-[#7c2d23] border border-[#e5cfb7] shrink-0">
                  {activeFamily.ancestralHall}
                </span>
              )}
            </div>
          </div>

          {isAdmin && families.length > 0 && (
            <div className="hidden lg:flex items-center gap-1.5 ml-2 pl-3 border-l border-[#e5d7c3]">
              <Users className="w-3.5 h-3.5 text-[#8c7763]" />
              <select
                aria-label="切换家族"
                value={activeFamily?.id || activeFamilyId}
                onChange={(e) => setActiveFamilyId(e.target.value)}
                className="text-xs font-medium bg-[#faf5ec] border border-[#decbb2] rounded-lg px-2.5 py-1.5 text-[#3e2f23] focus:outline-none focus:ring-2 focus:ring-[#7c2d23]/30 cursor-pointer"
              >
                {families.map((fam) => (
                  <option key={fam.id} value={fam.id}>
                    {fam.name} ({fam.id}.md)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Center: View Switcher */}
        <nav className="flex items-center gap-1 bg-[#f3eadc] p-1 rounded-xl border border-[#e4d5c0]">
          {navItems
            .filter((item) => !item.adminOnly || isAdmin)
            .map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#7c2d23] text-white shadow-xs'
                      : 'text-[#5b493a] hover:bg-[#eadcc8]/70'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
        </nav>

        {/* Right: User & Logout */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#faf5ec] border border-[#e6d7c3] text-xs">
            {isAdmin && <Shield className="w-3.5 h-3.5 text-[#7c2d23]" />}
            <span className="font-medium text-[#2c221b]">
              {currentUser.displayName || currentUser.username}
            </span>
            <span className="text-[#8a7764]">
              ({isAdmin ? '超级管理员' : '家族成员'})
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            title="退出登录"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#6e5d4f] hover:text-[#7c2d23] hover:bg-[#f4eae0] border border-transparent hover:border-[#e5d4c0] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">退出</span>
          </button>
        </div>
      </div>

      {/* Mobile admin family selector */}
      {isAdmin && families.length > 0 && (
        <div className="lg:hidden px-4 py-2 bg-[#faf5ec] border-t border-[#ece0ce] flex items-center justify-between text-xs">
          <span className="text-[#6e5d4f]">当前管理家族：</span>
          <select
            aria-label="移动端切换家族"
            value={activeFamily?.id || activeFamilyId}
            onChange={(e) => setActiveFamilyId(e.target.value)}
            className="bg-white border border-[#decbb2] rounded-md px-2 py-1 text-[#2c221b]"
          >
            {families.map((fam) => (
              <option key={fam.id} value={fam.id}>
                {fam.name} ({fam.id}.md)
              </option>
            ))}
          </select>
        </div>
      )}
    </header>
  );
};
