import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  FileDown,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STORES } from '../data/seedData';
import type { GroceryCategory, StoreId } from '../types';
import {
  exportGroceryListToPDF,
  exportRemindersICS,
  shareOrCopyForReminderApp,
} from '../utils/exportAndSync';
import {
  calculateStoreComparison,
  compileGroceryList,
  formatScaledAmount,
  GROCERY_CATEGORY_ORDER,
} from '../utils/scaling';

interface GroceryChecklistProps {
  onGoToDeals: () => void;
}

export const GroceryChecklist: React.FC<GroceryChecklistProps> = ({ onGoToDeals }) => {
  const {
    slots,
    recipes,
    customGroceryItems,
    checkedKeys,
    deals,
    profile,
    selectedStoreId,
    setSelectedStoreId,
    weekId,
    toggleGroceryChecked,
    addCustomGroceryItem,
    removeCustomGroceryItem,
    clearCheckedGroceryItems,
    logAnalyticsEvent,
    showToast,
  } = useApp();

  const [filterMode, setFilterMode] = useState<'all' | 'remaining' | 'ebt' | 'nonebt'>('all');
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState(1);
  const [newUnit, setNewUnit] = useState('item');
  const [newCategory, setNewCategory] = useState<GroceryCategory>('Produce');
  const [newCost, setNewCost] = useState(2.5);
  const [newEbt, setNewEbt] = useState(true);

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

  const activeStoreSummary = useMemo(
    () =>
      storeComparisons.find((s) => s.storeId === selectedStoreId) ??
      storeComparisons[0],
    [selectedStoreId, storeComparisons],
  );

  const filteredItems = useMemo(() => {
    return compiledItems.filter((item) => {
      if (filterMode === 'remaining' && checkedKeys.includes(item.key)) return false;
      if (filterMode === 'ebt' && !item.ebtEligible) return false;
      if (filterMode === 'nonebt' && item.ebtEligible) return false;
      return true;
    });
  }, [checkedKeys, compiledItems, filterMode]);

  const checkedCount = compiledItems.filter((i) => checkedKeys.includes(i.key)).length;
  const activeStoreInfo = STORES.find((s) => s.id === selectedStoreId) ?? STORES[0];

  const handleExportPDF = () => {
    exportGroceryListToPDF(
      compiledItems,
      checkedKeys,
      activeStoreSummary,
      profile.familySize,
      weekId.replace('week_', ''),
    );
    void logAnalyticsEvent('pdf_exported', activeStoreSummary.totalSavings);
    showToast('Exported categorized grocery checklist & EBT breakdown to PDF.');
  };

  const handleSyncICS = () => {
    exportRemindersICS(
      slots,
      recipes,
      profile.prepReminderDay,
      profile.prepReminderTime,
      compiledItems.length,
    );
    void logAnalyticsEvent('ics_synced');
    showToast('Downloaded .ics grocery & meal prep reminders.');
  };

  const handleShareReminders = async () => {
    const mode = await shareOrCopyForReminderApp(
      compiledItems,
      checkedKeys,
      activeStoreInfo.name,
    );
    showToast(
      mode === 'shared'
        ? 'Shared grocery checklist with your reminder app.'
        : 'Copied checklist formatted for Apple Reminders / Google Tasks.',
    );
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await addCustomGroceryItem({
      name: newName.trim(),
      amount: newAmount,
      unit: newUnit.trim() || 'item',
      category: newCategory,
      estimatedCost: newCost,
      ebtEligible: newEbt,
    });
    setNewName('');
  };

  return (
    <div className="space-y-6">
      {/* EBT & Store Cost Breakdown Header */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Net Estimate ({activeStoreInfo.name})
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900 dark:text-stone-100">
            ${activeStoreSummary.finalNetCost.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 font-mono">
            {checkedCount} / {compiledItems.length} checked off
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            EBT SNAP Covered
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            ${activeStoreSummary.ebtCoveredTotal.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 font-mono">
            Monthly EBT budget: ${profile.ebtMonthlyBudget.toFixed(0)}
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Coupon &amp; EBT Match Savings
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            -${(activeStoreSummary.couponSavings + activeStoreSummary.ebtDoubleUpSavings).toFixed(2)}
          </p>
          <button
            onClick={onGoToDeals}
            className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            {profile.clippedCouponIds.length} clipped coupons →
          </button>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Non-EBT Out-of-Pocket
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400">
            ${activeStoreSummary.nonEbtOutOfPocket.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Non-food &amp; ineligible items
          </p>
        </div>
      </div>

      {/* Store Comparison Selector */}
      <section className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-base text-stone-900 dark:text-stone-100">
            Compare Stores for This Week&apos;s Cart
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Click a store to recalculate aisle prices, clipped coupons, and EBT Double Up Food Bucks.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {storeComparisons.map((store, idx) => {
            const selected = store.storeId === selectedStoreId;
            return (
              <button
                key={store.storeId}
                onClick={() => setSelectedStoreId(store.storeId as StoreId)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  selected
                    ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60'
                    : 'border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {store.storeName}
                  </span>
                  {idx === 0 && (
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Lowest
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-base font-semibold text-stone-900 dark:text-stone-100">
                  ${store.finalNetCost.toFixed(2)}
                </p>
                <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400 mt-0.5">
                  {store.doubleUpFoodBucks ? '2x EBT Produce' : `${store.matchedDealCount} deals`}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Actions & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-lg">
          {(
            [
              ['all', `All (${compiledItems.length})`],
              ['remaining', `Remaining (${compiledItems.length - checkedCount})`],
              ['ebt', 'EBT Eligible'],
              ['nonebt', 'Non-EBT'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilterMode(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterMode === id
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {checkedCount > 0 && (
            <button
              onClick={() => void clearCheckedGroceryItems()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Uncheck All
            </button>
          )}
          <button
            onClick={() => void handleShareReminders()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
          >
            <Share2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            Send to Reminders App
          </button>
          <button
            onClick={handleSyncICS}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 whitespace-nowrap"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            Calendar (.ics)
          </button>
          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
          >
            <FileDown className="w-3.5 h-3.5" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Add Custom Grocery Item Form */}
      <form
        onSubmit={(e) => void handleAddCustom(e)}
        className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-4">
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
            Add Extra Item
          </label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g., Paper towels, Coffee beans..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
          />
        </div>
        <div className="sm:col-span-1">
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
            Qty
          </label>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={newAmount}
            onChange={(e) => setNewAmount(Number(e.target.value) || 1)}
            className="w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
            Unit
          </label>
          <input
            type="text"
            value={newUnit}
            onChange={(e) => setNewUnit(e.target.value)}
            className="w-full px-2.5 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
            Aisle
          </label>
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as GroceryCategory)}
            className="w-full px-2 py-2 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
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
            Est $
          </label>
          <input
            type="number"
            min={0}
            step={0.25}
            value={newCost}
            onChange={(e) => setNewCost(Number(e.target.value) || 0)}
            className="w-full px-2 py-2 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
          />
        </div>
        <div className="sm:col-span-2 flex items-center justify-between gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-stone-700 dark:text-stone-300">
            <input
              type="checkbox"
              checked={newEbt}
              onChange={(e) => setNewEbt(e.target.checked)}
            />
            EBT
          </label>
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </form>

      {/* Categorized Checklist */}
      {filteredItems.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-10 text-center">
          <p className="text-sm text-stone-600 dark:text-stone-300">
            Your grocery checklist is empty. Drag meals onto your 7-day calendar or add an item above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {GROCERY_CATEGORY_ORDER.map((category) => {
            const items = filteredItems.filter((i) => i.category === category);
            if (items.length === 0) return null;
            const catTotal = items.reduce((s, i) => s + i.bestStoreCost, 0);

            return (
              <section
                key={category}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between bg-stone-50/70 dark:bg-stone-900">
                  <h3 className="font-display font-semibold text-sm text-stone-900 dark:text-stone-100">
                    {category}
                  </h3>
                  <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                    {items.length} items · ${catTotal.toFixed(2)}
                  </span>
                </div>

                <div className="divide-y divide-stone-200 dark:divide-stone-800">
                  {items.map((item) => {
                    const checked = checkedKeys.includes(item.key);
                    return (
                      <div
                        key={item.key}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-stone-50/80 dark:hover:bg-stone-800/40 transition-colors"
                      >
                        <button
                          onClick={() => void toggleGroceryChecked(item.key)}
                          className="flex items-start gap-3 text-left min-w-0 flex-1"
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? 'bg-emerald-700 border-emerald-700 text-white'
                                : 'border-stone-300 dark:border-stone-600'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium ${
                                checked
                                  ? 'line-through text-stone-400 dark:text-stone-500'
                                  : 'text-stone-900 dark:text-stone-100'
                              }`}
                            >
                              {item.name}
                              <span className="ml-2 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                                {formatScaledAmount(item.amount)} {item.unit}
                              </span>
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                              {item.sourceRecipes.join(', ')}
                              {item.matchedDeals.length > 0 && (
                                <span className="ml-2 text-emerald-700 dark:text-emerald-400 font-medium">
                                  · Deal: {item.matchedDeals[0].discountText}
                                </span>
                              )}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                          <span
                            className={
                              item.ebtEligible
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {item.ebtEligible ? 'EBT' : 'Non-EBT'}
                          </span>
                          <span className="text-stone-800 dark:text-stone-200 w-12 text-right">
                            ${item.bestStoreCost.toFixed(2)}
                          </span>
                          {item.isCustom && item.customId && (
                            <button
                              onClick={() => void removeCustomGroceryItem(item.customId!)}
                              aria-label={`Remove ${item.name}`}
                              className="p-1 text-stone-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
