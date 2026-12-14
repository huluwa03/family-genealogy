import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginPage } from './components/LoginPage';
import { TopNav } from './components/TopNav';
import { HomeAnnouncements } from './components/HomeAnnouncements';
import { FamilyTreeCanvas } from './components/FamilyTreeCanvas';
import { AdminPanel } from './components/AdminPanel';

const MainShell: React.FC = () => {
  const { currentUser, activeTab, toasts } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#faf6ef] text-[#2c221b]">
      {!currentUser ? (
        <LoginPage />
      ) : (
        <>
          <TopNav />
          <main className="flex-1 pb-10">
            {activeTab === 'home' && <HomeAnnouncements />}
            {activeTab === 'tree' && <FamilyTreeCanvas />}
            {activeTab === 'admin' && <AdminPanel />}
          </main>
        </>
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium border ${
                t.type === 'error'
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : t.type === 'info'
                    ? 'bg-[#fffdf9] text-[#4a3b2f] border-[#decbb2]'
                    : 'bg-[#2f5d46] text-white border-[#244a37]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}

export default App;
