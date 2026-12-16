import React, { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, ShieldAlert, ShieldCheck, Search } from 'lucide-react';
import { OWNER_EMAIL, useApp } from '../context/AppContext';
import type { AnalyticsEventRecord, SubscriptionTier, UserProfile } from '../types';

export const OwnersDashboard: React.FC = () => {
  const { isOwner, firebaseUser, signInWithGoogle, loadOwnerDashboardData, adminUpdateUserTier, showToast } =
    useApp();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [events, setEvents] = useState<AnalyticsEventRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | SubscriptionTier>('all');

  const fetchOwnerData = async () => {
    setLoading(true);
    try {
      const res = await loadOwnerDashboardData();
      setUsers(res.users);
      setEvents(res.events);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOwner) {
      void fetchOwnerData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner]);

  const metrics = useMemo(() => {
    const totalAccounts = users.length;
    const premiumCount = users.filter((u) => u.subscriptionTier === 'premium').length;
    const freeCount = totalAccounts - premiumCount;
    const estMrr = users.reduce((sum, u) => {
      if (u.subscriptionTier !== 'premium') return sum;
      return sum + (u.billingCycle === 'annual' ? 59 / 12 : 6.99);
    }, 0);
    const totalEbtTracked = events.reduce((sum, e) => sum + (e.ebtSavingsUsd || 0), 0);
    const avgFamilySize =
      totalAccounts > 0
        ? users.reduce((sum, u) => sum + (u.familySize || 1), 0) / totalAccounts
        : 0;

    const eventBreakdown = new Map<string, number>();
    for (const ev of events) {
      eventBreakdown.set(ev.eventType, (eventBreakdown.get(ev.eventType) || 0) + 1);
    }

    return {
      totalAccounts,
      premiumCount,
      freeCount,
      estMrr,
      totalEbtTracked,
      avgFamilySize,
      eventBreakdown: Array.from(eventBreakdown.entries()),
    };
  }, [events, users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (tierFilter !== 'all' && u.subscriptionTier !== tierFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [search, tierFilter, users]);

  const handleExportCSV = () => {
    const headers = ['UID', 'Name', 'Email', 'Role', 'Tier', 'Billing', 'FamilySize', 'EBTBudget'];
    const rows = users.map((u) => [
      u.uid,
      `"${(u.displayName || '').replace(/"/g, '""')}"`,
      u.email,
      u.role,
      u.subscriptionTier,
      u.billingCycle || 'monthly',
      String(u.familySize),
      String(u.ebtMonthlyBudget || 0),
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `meal-mama-meal-prep-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported owner accounts & analytics CSV.');
  };

  if (!isOwner) {
    return (
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-8 max-w-xl mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-stone-900 dark:text-stone-100">
          Owner Access Required
        </h2>
        <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
          Account management and platform-wide user analytics are restricted to the verified application owner ({OWNER_EMAIL}).
        </p>
        {!firebaseUser && (
          <button
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center justify-center px-5 py-2.5 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
          >
            Sign In as Owner
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <div>
            <h2 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
              Platform Accounts &amp; Revenue Analytics
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Live Firestore telemetry for registered households, subscription conversion, and EBT usage.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void fetchOwnerData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900"
          >
            <Download className="w-3.5 h-3.5" />
            Export Accounts CSV
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Total Accounts</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900 dark:text-stone-100">
            {metrics.totalAccounts}
          </p>
          <p className="mt-1 text-xs font-mono text-stone-500 dark:text-stone-400">
            Avg household: {metrics.avgFamilySize.toFixed(1)} people
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Premium Subscribers
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            {metrics.premiumCount}
          </p>
          <p className="mt-1 text-xs font-mono text-stone-500 dark:text-stone-400">
            {metrics.freeCount} Free ·{' '}
            {metrics.totalAccounts > 0
              ? `${Math.round((metrics.premiumCount / metrics.totalAccounts) * 100)}% conversion`
              : '0%'}
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">Estimated MRR</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900 dark:text-stone-100">
            ${metrics.estMrr.toFixed(2)}
          </p>
          <p className="mt-1 text-xs font-mono text-stone-500 dark:text-stone-400">
            Monthly recurring estimate
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Tracked User Events
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900 dark:text-stone-100">
            {events.length}
          </p>
          <p className="mt-1 text-xs font-mono text-emerald-700 dark:text-emerald-400">
            ${metrics.totalEbtTracked.toFixed(2)} EBT savings logged
          </p>
        </div>
      </div>

      {/* Activity Breakdown Bar Summary */}
      <section className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-3">
        <h3 className="font-display text-sm font-semibold text-stone-900 dark:text-stone-100">
          Feature Engagement Breakdown
        </h3>
        {metrics.eventBreakdown.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-stone-400">
            No telemetry events recorded yet. Actions like updating meal plans, clipping coupons, and exporting PDFs will appear here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {metrics.eventBreakdown.map(([type, count]) => {
              const pct = Math.min(100, Math.round((count / Math.max(1, events.length)) * 100));
              return (
                <div key={type} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-stone-700 dark:text-stone-300 capitalize">
                      {type.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono text-stone-500 dark:text-stone-400">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Accounts Table */}
      <section className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -transtone-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search accounts by name or email..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-lg">
            {(['all', 'free', 'premium'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTierFilter(t)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize ${
                  tierFilter === t
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 dark:bg-stone-800/60 text-stone-500 dark:text-stone-400 border-b border-stone-200 dark:border-stone-800">
              <tr>
                <th className="py-2.5 px-4 font-medium">Account</th>
                <th className="py-2.5 px-4 font-medium">Email</th>
                <th className="py-2.5 px-4 font-medium">Role</th>
                <th className="py-2.5 px-4 font-medium text-right">Family Size</th>
                <th className="py-2.5 px-4 font-medium text-right">EBT Budget</th>
                <th className="py-2.5 px-4 font-medium">Tier</th>
                <th className="py-2.5 px-4 font-medium text-right">Manage Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {filteredUsers.map((u) => (
                <tr key={u.uid} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                  <td className="py-3 px-4 font-semibold text-stone-900 dark:text-stone-100">
                    {u.displayName}
                  </td>
                  <td className="py-3 px-4 text-stone-600 dark:text-stone-300 font-mono">
                    {u.email}
                  </td>
                  <td className="py-3 px-4 capitalize text-stone-600 dark:text-stone-300">
                    {u.role}
                  </td>
                  <td className="py-3 px-4 text-right font-mono">{u.familySize}</td>
                  <td className="py-3 px-4 text-right font-mono">
                    ${(u.ebtMonthlyBudget || 0).toFixed(0)}
                  </td>
                  <td className="py-3 px-4 font-medium capitalize">
                    <span
                      className={
                        u.subscriptionTier === 'premium'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-stone-600 dark:text-stone-400'
                      }
                    >
                      {u.subscriptionTier}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={async () => {
                        const nextTier: SubscriptionTier =
                          u.subscriptionTier === 'premium' ? 'free' : 'premium';
                        await adminUpdateUserTier(u.uid, nextTier);
                        await fetchOwnerData();
                      }}
                      className="px-2.5 py-1 rounded border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-[11px] font-medium"
                    >
                      Set {u.subscriptionTier === 'premium' ? 'Free' : 'Premium'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
