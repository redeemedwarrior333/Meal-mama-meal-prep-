import React, { useState } from 'react';
import { Bell, Check, LogIn, LogOut, Minus, Plus, Shield, Sparkles } from 'lucide-react';
import { MAX_FREE_CUSTOM_RECIPES, useApp } from '../context/AppContext';
import { DAY_NAMES, DIETARY_OPTIONS, STORES } from '../data/seedData';
import type { BillingCycle, DietaryRestriction, StoreId } from '../types';

export const ProfileAndReminders: React.FC = () => {
  const {
    firebaseUser,
    profile,
    isOwner,
    signInWithGoogle,
    logout,
    updatePreferences,
    updateSubscription,
    sendTestReminder,
    customRecipeCount,
  } = useApp();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [ebtBudget, setEbtBudget] = useState(profile.ebtMonthlyBudget);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(profile.billingCycle || 'monthly');

  const toggleDietary = (tag: DietaryRestriction) => {
    const exists = profile.dietaryRestrictions.includes(tag);
    const next = exists
      ? profile.dietaryRestrictions.filter((t) => t !== tag)
      : [...profile.dietaryRestrictions, tag];
    void updatePreferences({ dietaryRestrictions: next });
  };

  return (
    <div className="space-y-8">
      {/* Account & Profile Header */}
      <section className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-display text-xl font-bold shrink-0">
            {(profile.displayName || 'L')[0].toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
                {profile.displayName}
              </h2>
              {isOwner && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <Shield className="w-3.5 h-3.5" />
                  Owner
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              {firebaseUser
                ? `${profile.email} · Synced across devices`
                : 'Using local offline profile · Sign in with Google to save favorites & sync across devices'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {firebaseUser ? (
            <button
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          ) : (
            <button
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <LogIn className="w-4 h-4" />
              Sign In with Google
            </button>
          )}
        </div>
      </section>

      {/* Household Size, Dietary Restrictions & EBT Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-6 space-y-5">
          <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
            Household &amp; EBT Budget Settings
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                Profile Display Name
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                />
                <button
                  onClick={() => void updatePreferences({ displayName: displayName.trim() || 'Planner' })}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Save
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                Family Size (Default Serving Scale)
              </label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() =>
                    void updatePreferences({ familySize: Math.max(1, profile.familySize - 1) })
                  }
                  aria-label="Decrease family size"
                  className="p-2 rounded-lg border border-stone-200 dark:border-stone-700"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono text-base font-semibold min-w-[84px] text-center">
                  {profile.familySize} {profile.familySize === 1 ? 'person' : 'people'}
                </span>
                <button
                  onClick={() =>
                    void updatePreferences({ familySize: Math.min(16, profile.familySize + 1) })
                  }
                  aria-label="Increase family size"
                  className="p-2 rounded-lg border border-stone-200 dark:border-stone-700"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                Monthly EBT SNAP Budget (USD)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  max={5000}
                  step={10}
                  value={ebtBudget}
                  onChange={(e) => setEbtBudget(Number(e.target.value) || 0)}
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                />
                <button
                  onClick={() => void updatePreferences({ ebtMonthlyBudget: ebtBudget })}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Set
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                Preferred Primary Grocery Store
              </label>
              <select
                value={profile.preferredStoreId}
                onChange={(e) =>
                  void updatePreferences({ preferredStoreId: e.target.value as StoreId })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
              >
                {STORES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-2">
              Dietary Restrictions (warns when scheduling incompatible recipes)
            </label>
            <div className="flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((tag) => {
                const active = profile.dietaryRestrictions.includes(tag);
                return (
                  <button
                    key={tag}
                    onClick={() => toggleDietary(tag)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                      active
                        ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium'
                        : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Push Notifications & Meal Prep Reminders */}
        <section className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-stone-900 dark:text-stone-100">
              Push Notifications &amp; Prep Reminders
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={profile.remindersEnabled}
                onChange={(e) => void updatePreferences({ remindersEnabled: e.target.checked })}
              />
              Enable Push Alerts
            </label>
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
            Receive local browser and service worker push notifications for your weekly batch prep day and per-meal thaw/cook reminders set on your calendar.
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                Weekly Batch Prep Day
              </label>
              <select
                value={profile.prepReminderDay}
                onChange={(e) => void updatePreferences({ prepReminderDay: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
              >
                {DAY_NAMES.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                Weekly Prep Reminder Time
              </label>
              <input
                type="time"
                value={profile.prepReminderTime}
                onChange={(e) => void updatePreferences({ prepReminderTime: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Test browser notification delivery now
            </span>
            <button
              onClick={() => void sendTestReminder()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-white"
            >
              <Bell className="w-3.5 h-3.5" />
              Send Test Notification
            </button>
          </div>
        </section>
      </div>

      {/* Subscription Tiers */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
              Subscription Plans
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Compare concrete tier limits across Home Cook Free and Family Chef Premium.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-lg">
            <button
              onClick={() => setBillingCycle('monthly')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                billingCycle === 'monthly'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle('annual')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                billingCycle === 'annual'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              Annual (Save 30%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Free Tier */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                    For solo planners &amp; starters
                  </p>
                  <h4 className="font-display text-xl font-bold text-stone-900 dark:text-stone-100">
                    Home Cook Free
                  </h4>
                </div>
                <p className="font-mono text-2xl font-bold text-stone-900 dark:text-stone-100">$0</p>
              </div>

              <ul className="space-y-2 text-xs text-stone-600 dark:text-stone-300 pt-2 border-t border-stone-200 dark:border-stone-800">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  Up to {MAX_FREE_CUSTOM_RECIPES} custom recipes ({customRecipeCount} used)
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  Current-week 7-day meal calendar &amp; dynamic serving scaling
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  EBT SNAP cost tracking, store deals &amp; PDF/ICS export
                </li>
              </ul>
            </div>

            <button
              disabled={profile.subscriptionTier === 'free'}
              onClick={() => void updateSubscription('free', billingCycle)}
              className={`w-full py-2.5 text-xs font-medium rounded-lg border transition-colors ${
                profile.subscriptionTier === 'free'
                  ? 'border-stone-200 dark:border-stone-800 text-stone-400 cursor-default'
                  : 'border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              {profile.subscriptionTier === 'free' ? 'Current Active Plan' : 'Switch to Free'}
            </button>
          </div>

          {/* Premium Tier */}
          <div className="bg-white dark:bg-stone-900 border border-emerald-700/60 dark:border-emerald-600/60 rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    For families &amp; bulk batch preppers
                  </p>
                  <h4 className="font-display text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    Family Chef Premium
                    <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  </h4>
                </div>
                <div className="text-right">
                  <p className="font-mono text-2xl font-bold text-stone-900 dark:text-stone-100">
                    {billingCycle === 'monthly' ? '$6.99' : '$59'}
                  </p>
                  <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
                    {billingCycle === 'monthly' ? 'per month' : 'per year'}
                  </p>
                </div>
              </div>

              <ul className="space-y-2 text-xs text-stone-600 dark:text-stone-300 pt-2 border-t border-stone-200 dark:border-stone-800">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  Unlimited custom recipes &amp; family household templates
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  Multi-week calendar planning (advance weeks &amp; rotation archive)
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  Cross-device cloud sync, priority push alerts &amp; full EBT match reports
                </li>
              </ul>
            </div>

            <button
              disabled={profile.subscriptionTier === 'premium'}
              onClick={() => void updateSubscription('premium', billingCycle)}
              className={`w-full py-2.5 text-xs font-medium rounded-lg transition-colors ${
                profile.subscriptionTier === 'premium'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-700/40 cursor-default'
                  : 'bg-emerald-700 hover:bg-emerald-800 text-white'
              }`}
            >
              {profile.subscriptionTier === 'premium'
                ? 'Current Active Plan'
                : 'Upgrade to Family Chef Premium'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
