import React, { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Menu,
  Moon,
  Plus,
  ShieldCheck,
  ShoppingBasket,
  Sun,
  Tag,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { AppView } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface NavigationShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenNewRecipe: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'calendar', label: 'Meal Calendar', icon: CalendarDays },
  { id: 'recipes', label: 'Recipe Library', icon: BookOpen },
  { id: 'grocery', label: 'Grocery List', icon: ShoppingBasket },
  { id: 'deals', label: 'Deals & EBT', icon: Tag },
  { id: 'profile', label: 'Profile & Plan', icon: User },
  { id: 'owner', label: 'Owner Console', icon: ShieldCheck },
];

const VIEW_LABELS: Record<AppView, string> = {
  calendar: 'Weekly Meal Calendar',
  recipes: 'Recipe Library',
  grocery: 'Categorized Grocery List',
  deals: 'Store Deals & EBT Savings',
  profile: 'Household Profile & Reminders',
  owner: 'Owner Analytics Console',
};

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeView,
  onNavigate,
  onOpenNewRecipe,
  children,
}) => {
  const { profile, theme, toggleTheme, firebaseUser, isOwner, slots, toastMessage } = useApp();
  const isOnline = useOnlineStatus();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4 bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <span className="font-display text-lg font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap">
            Meal Mama Meal Prep
          </span>
          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="lg:hidden p-1.5 text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Workspace sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70 hover:text-stone-900 dark:hover:text-stone-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 dark:border-stone-800 pt-4 px-2 space-y-2 text-xs text-stone-500 dark:text-stone-400">
          <div className="flex items-center justify-between">
            <span>Household Size</span>
            <span className="font-mono font-semibold text-stone-800 dark:text-stone-200">
              {profile.familySize} {profile.familySize === 1 ? 'person' : 'people'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Planned Meals</span>
            <span className="font-mono font-semibold text-stone-800 dark:text-stone-200">
              {slots.length} slots
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Plan Tier</span>
            <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
              {profile.subscriptionTier === 'premium' ? 'Premium' : 'Free'}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-3 pt-4 border-t border-stone-200 dark:border-stone-800">
        <PWAInstallButton />

        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
        </div>

        <button
          onClick={() => handleSelect('profile')}
          className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800/70 transition-colors text-left"
        >
          <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center text-xs font-semibold shrink-0">
            {(profile.displayName || 'M')[0].toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
              {profile.displayName}
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
              {firebaseUser ? (isOwner ? 'Owner Account' : 'Cloud Synced') : 'Offline Local Mode'}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/95 dark:bg-stone-900/95 backdrop-blur border-b border-stone-200 dark:border-stone-800 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-stone-400 dark:text-stone-500 hidden sm:inline whitespace-nowrap">
                Workspace
              </span>
              <span className="text-stone-300 dark:text-stone-700 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-base sm:text-lg text-stone-900 dark:text-stone-100 truncate">
                {VIEW_LABELS[activeView]}
              </h1>
            </div>
          </div>

          <nav className="hidden xl:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-300">
            <button
              onClick={() => onNavigate('calendar')}
              className={`hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'calendar' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-emerald-600 decoration-2' : ''
              }`}
            >
              Calendar
            </button>
            <button
              onClick={() => onNavigate('recipes')}
              className={`hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'recipes' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-emerald-600 decoration-2' : ''
              }`}
            >
              Recipes
            </button>
            <button
              onClick={() => onNavigate('grocery')}
              className={`hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'grocery' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-emerald-600 decoration-2' : ''
              }`}
            >
              Groceries
            </button>
            <button
              onClick={() => onNavigate('deals')}
              className={`hover:text-stone-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'deals' ? 'text-stone-900 dark:text-white underline underline-offset-8 decoration-emerald-600 decoration-2' : ''
              }`}
            >
              Coupons &amp; EBT
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onOpenNewRecipe}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New Recipe
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Offline Connectivity Indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 text-white px-3.5 py-2 text-xs font-medium shadow-lg">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline Mode — Changes saved locally &amp; sync on reconnect</span>
        </div>
      )}

      {/* Action Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 px-4 py-2.5 text-xs sm:text-sm font-medium shadow-lg border border-stone-700 dark:border-stone-300 max-w-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};
