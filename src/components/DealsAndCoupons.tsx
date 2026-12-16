import React, { useMemo, useState } from 'react';
import { Check, Plus, Scissors, Store, Tag } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STORES } from '../data/seedData';
import type { GroceryCategory, StoreId } from '../types';
import { calculateStoreComparison, compileGroceryList, GROCERY_CATEGORY_ORDER } from '../utils/scaling';

export const DealsAndCoupons: React.FC = () => {
  const {
    deals,
    profile,
    slots,
    recipes,
    customGroceryItems,
    selectedStoreId,
    setSelectedStoreId,
    toggleClipDeal,
    addCustomDeal,
    showToast,
  } = useApp();

  const [storeFilter, setStoreFilter] = useState<'all' | StoreId>('all');
  const [dealTypeFilter, setDealTypeFilter] = useState<'all' | 'weekly_deal' | 'coupon' | 'ebt_match'>('all');
  const [ebtOnly, setEbtOnly] = useState(false);

  // Add custom store deal state
  const [showAddDeal, setShowAddDeal] = useState(false);
  const [cStoreId, setCStoreId] = useState<StoreId>('kroger');
  const [cTitle, setCTitle] = useState('');
  const [cKeyword, setCKeyword] = useState('');
  const [cCategory, setCCategory] = useState<GroceryCategory>('Produce');
  const [cDiscountText, setCDiscountText] = useState('$1.50 off');
  const [cSavings, setCSavings] = useState(1.5);
  const [cEbt, setCEbt] = useState(true);
  const [cDoubleUp, setCDoubleUp] = useState(false);

  const compiledItems = useMemo(
    () =>
      compileGroceryList(
        slots,
        recipes,
        customGroceryItems,
        deals,
        profile.clippedCouponIds,
        selectedStoreId,
      ),
    [customGroceryItems, deals, profile.clippedCouponIds, recipes, selectedStoreId, slots],
  );

  const storeComparisons = useMemo(
    () =>
      calculateStoreComparison(
        slots,
        recipes,
        customGroceryItems,
        deals,
        profile.clippedCouponIds,
      ),
    [customGroceryItems, deals, profile.clippedCouponIds, recipes, slots],
  );

  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
      if (storeFilter !== 'all' && d.storeId !== storeFilter) return false;
      if (dealTypeFilter !== 'all' && d.dealType !== dealTypeFilter) return false;
      if (ebtOnly && !d.ebtEligible) return false;
      return true;
    });
  }, [dealTypeFilter, deals, ebtOnly, storeFilter]);

  const handleCreateDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim() || !cKeyword.trim()) {
      showToast('Enter a deal title and ingredient keyword.');
      return;
    }
    await addCustomDeal({
      storeId: cStoreId,
      title: cTitle.trim(),
      itemKeyword: cKeyword.trim().toLowerCase(),
      category: cCategory,
      discountText: cDiscountText.trim() || `$${cSavings.toFixed(2)} off`,
      savingsAmount: cSavings,
      dealType: 'coupon',
      ebtEligible: cEbt,
      doubleUpEligible: cDoubleUp,
      expiresAt: '2026-12-31',
    });
    setCTitle('');
    setCKeyword('');
    setShowAddDeal(false);
  };

  return (
    <div className="space-y-6">
      {/* Multi-Store EBT Savings Comparison Table */}
      <section className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-stone-900 dark:text-stone-100">
              Store-by-Store EBT SNAP &amp; Coupon Savings Matrix
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Calculated live against your {compiledItems.length} scheduled weekly grocery items.
            </p>
          </div>
          <button
            onClick={() => setShowAddDeal((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Store Coupon
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 dark:bg-stone-800/60 text-stone-500 dark:text-stone-400 border-b border-stone-200 dark:border-stone-800">
              <tr>
                <th className="py-2.5 px-4 font-medium">Retailer</th>
                <th className="py-2.5 px-4 font-medium">EBT Program</th>
                <th className="py-2.5 px-4 font-medium text-right">Store Subtotal</th>
                <th className="py-2.5 px-4 font-medium text-right">Coupon Savings</th>
                <th className="py-2.5 px-4 font-medium text-right">EBT Double Up</th>
                <th className="py-2.5 px-4 font-medium text-right">EBT Covered</th>
                <th className="py-2.5 px-4 font-medium text-right">Net Total</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {storeComparisons.map((row) => {
                const info = STORES.find((s) => s.id === row.storeId)!;
                const isSelected = row.storeId === selectedStoreId;
                return (
                  <tr
                    key={row.storeId}
                    className={`hover:bg-stone-50 dark:hover:bg-stone-800/40 ${
                      isSelected ? 'bg-emerald-50/50 dark:bg-emerald-950/30' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-semibold text-stone-900 dark:text-stone-100">
                      {row.storeName}
                    </td>
                    <td className="py-3 px-4 text-stone-600 dark:text-stone-300">
                      {info.doubleUpFoodBucks
                        ? `Double Up 2x Produce (up to $${info.doubleUpCapUsd})`
                        : info.ebtDeliveryAvailable
                          ? 'In-store & EBT Delivery'
                          : 'In-store EBT SNAP'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">${row.storeSubtotal.toFixed(2)}</td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700 dark:text-emerald-400">
                      -${row.couponSavings.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-700 dark:text-emerald-400">
                      -${row.ebtDoubleUpSavings.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-stone-800 dark:text-stone-200">
                      ${row.ebtCoveredTotal.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-stone-900 dark:text-stone-100">
                      ${row.finalNetCost.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          setSelectedStoreId(row.storeId);
                          showToast(`Set ${row.storeName} as active grocery store.`);
                        }}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium ${
                          isSelected
                            ? 'bg-emerald-700 text-white'
                            : 'border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                        }`}
                      >
                        {isSelected ? 'Active Store' : 'Select'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Custom Store Coupon Form */}
      {showAddDeal && (
        <form
          onSubmit={(e) => void handleCreateDeal(e)}
          className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
        >
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Store
            </label>
            <select
              value={cStoreId}
              onChange={(e) => setCStoreId(e.target.value as StoreId)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
            >
              {STORES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Coupon Title
            </label>
            <input
              required
              type="text"
              value={cTitle}
              onChange={(e) => setCTitle(e.target.value)}
              placeholder="e.g., Digital Coupon: Sweet Potatoes 2lb Bag"
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Match Ingredient Keyword
            </label>
            <input
              required
              type="text"
              value={cKeyword}
              onChange={(e) => setCKeyword(e.target.value)}
              placeholder="e.g., sweet potato"
              className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Category
            </label>
            <select
              value={cCategory}
              onChange={(e) => setCCategory(e.target.value as GroceryCategory)}
              className="w-full px-2.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
            >
              {GROCERY_CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-1">
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
              Save ($)
            </label>
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={cSavings}
              onChange={(e) => {
                const v = Number(e.target.value) || 0;
                setCSavings(v);
                setCDiscountText(`$${v.toFixed(2)} off`);
              }}
              className="w-full px-2 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
            />
          </div>

          <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={cEbt} onChange={(e) => setCEbt(e.target.checked)} />
                EBT SNAP Eligible
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={cDoubleUp}
                  onChange={(e) => setCDoubleUp(e.target.checked)}
                />
                Double Up Food Bucks Match
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddDeal(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
              >
                Save &amp; Clip Deal
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar for Weekly Deals & Coupons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value as 'all' | StoreId)}
            aria-label="Filter deals by store"
            className="px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
          >
            <option value="all">All Stores ({STORES.length})</option>
            {STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-lg">
            {(
              [
                ['all', 'All Offers'],
                ['weekly_deal', 'Weekly Ad'],
                ['coupon', 'Coupons'],
                ['ebt_match', 'EBT Double Up'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setDealTypeFilter(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  dealTypeFilter === id
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => setEbtOnly((v) => !v)}
          className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
            ebtOnly
              ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
              : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900'
          }`}
        >
          EBT Eligible Offers Only
        </button>
      </div>

      {/* Deal & Coupon Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredDeals.map((deal) => {
          const store = STORES.find((s) => s.id === deal.storeId);
          const clipped = profile.clippedCouponIds.includes(deal.id);
          const matchesCart = compiledItems.some((item) =>
            deal.itemKeyword === 'all_produce'
              ? item.category === 'Produce' && item.ebtEligible
              : item.name.toLowerCase().includes(deal.itemKeyword.toLowerCase()),
          );

          return (
            <article
              key={deal.id}
              className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800 dark:text-stone-200">
                    <Store className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    {store?.name || deal.storeId}
                  </span>
                  <span className="font-mono">Exp {deal.expiresAt}</span>
                </div>

                <h3 className="font-display font-semibold text-base text-stone-900 dark:text-stone-100 leading-snug">
                  {deal.title}
                </h3>

                <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {deal.discountText}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{deal.ebtEligible ? 'EBT SNAP Eligible' : 'Non-EBT'}</span>
                  {deal.doubleUpEligible && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        2x Produce Match
                      </span>
                    </>
                  )}
                </div>

                {deal.couponCode && (
                  <p className="font-mono text-xs text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-stone-400" />
                    Code: {deal.couponCode}
                  </p>
                )}

                {matchesCart && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Applies to items in your active weekly plan
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                  Est. save ${deal.savingsAmount.toFixed(2)}
                </span>
                <button
                  onClick={() => void toggleClipDeal(deal.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    clipped
                      ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-700/40'
                      : 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-white'
                  }`}
                >
                  {clipped ? <Check className="w-3.5 h-3.5" /> : <Scissors className="w-3.5 h-3.5" />}
                  {clipped ? 'Clipped' : 'Clip Offer'}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
