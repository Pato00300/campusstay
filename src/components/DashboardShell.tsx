import { LogOut, type LucideIcon } from 'lucide-react';
import React from 'react';
import { useAuth } from '../context/AuthContext';

export interface DashboardTab {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface DashboardShellProps {
  roleLabel: string;
  tabs: DashboardTab[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

export function DashboardShell({
  roleLabel,
  tabs,
  activeTab,
  onSelectTab,
  onNavigate,
  children,
}: DashboardShellProps) {
  const { user, logout } = useAuth();

  const handleLogout = async () => {
    await logout();
    onNavigate('/');
  };

  const activeTitle = tabs.find((t) => t.id === activeTab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="p-5 border-b border-slate-200">
          <p className="text-xs font-semibold text-[#0284C7]">{roleLabel}</p>
          <p className="mt-1 font-display font-bold text-[#0F294A] truncate">{user?.full_name}</p>
          <p className="text-xs text-slate-500 truncate">{user?.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Dashboard navigation">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-[#0F294A]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-sky-300' : 'text-[#0284C7]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Tab Selector */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3">
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-xs font-semibold text-[#0284C7]">{roleLabel}</p>
            <p className="font-display text-sm font-bold text-[#0F294A]">{user?.full_name}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs font-semibold text-rose-700 border border-rose-200 px-2.5 py-1.5 rounded-lg"
          >
            Sign Out
          </button>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 ${
                tab.id === activeTab
                  ? 'bg-[#0F294A] text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {tab.label}
              {typeof tab.badge === 'number' && tab.badge > 0 ? ` (${tab.badge})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Viewport */}
      <main className="flex-1 min-w-0">
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div className="text-sm text-slate-500">
            <span>{roleLabel}</span>
            <span className="mx-2">/</span>
            <span className="font-semibold text-[#0F294A]">{activeTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/browse')}
            className="text-xs font-semibold text-[#0284C7] hover:text-[#0F294A] whitespace-nowrap"
          >
            Browse Public Listings
          </button>
        </div>

        <div className="p-6 max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
