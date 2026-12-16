import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  Minus,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DAY_NAMES, SHORT_DAY_NAMES } from '../data/seedData';
import type { MealType, Recipe } from '../types';
import { exportRemindersICS } from '../utils/exportAndSync';
import { compileGroceryList, getDietaryConflicts, getRecipeCostBreakdown } from '../utils/scaling';

const MEAL_SLOTS: Array<{ type: MealType; label: string }> = [
  { type: 'breakfast', label: 'Breakfast' },
  { type: 'lunch', label: 'Lunch' },
  { type: 'dinner', label: 'Dinner' },
  { type: 'snack', label: 'Prep Snack' },
];

interface CalendarPlannerProps {
  onGoToGrocery: () => void;
  onInspectRecipe: (recipe: Recipe, servings?: number) => void;
}

export const CalendarPlanner: React.FC<CalendarPlannerProps> = ({
  onGoToGrocery,
  onInspectRecipe,
}) => {
  const {
    recipes,
    slots,
    profile,
    weekId,
    setWeekId,
    selectedStoreId,
    deals,
    customGroceryItems,
    addMealSlot,
    moveMealSlot,
    updateSlotServings,
    updateSlotReminder,
    removeMealSlot,
    clearWeekSlots,
    logAnalyticsEvent,
    showToast,
  } = useApp();

  const [paletteSearch, setPaletteSearch] = useState('');
  const [paletteFilter, setPaletteFilter] = useState<'all' | 'favorites'>('all');
  const [dragPayload, setDragPayload] = useState<
    { kind: 'recipe'; recipeId: string } | { kind: 'slot'; slotId: string } | null
  >(null);
  const [dropHighlight, setDropHighlight] = useState<string | null>(null);
  const [quickAssignTarget, setQuickAssignTarget] = useState<{
    dayIndex: number;
    mealType: MealType;
  } | null>(null);
  const [reminderEditSlotId, setReminderEditSlotId] = useState<string | null>(null);
  const [reminderDraft, setReminderDraft] = useState('17:30');

  const recipeMap = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);

  const filteredPalette = useMemo(() => {
    return recipes.filter((r) => {
      if (paletteFilter === 'favorites' && !profile.favoriteRecipeIds.includes(r.id)) {
        return false;
      }
      if (paletteSearch.trim()) {
        const q = paletteSearch.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.mealType.toLowerCase().includes(q) ||
          r.dietaryTags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [paletteFilter, paletteSearch, profile.favoriteRecipeIds, recipes]);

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

  const weeklyMetrics = useMemo(() => {
    let totalCost = 0;
    let ebtCost = 0;
    let totalServings = 0;
    for (const slot of slots) {
      const r = recipeMap.get(slot.recipeId);
      if (!r) continue;
      const bd = getRecipeCostBreakdown(r, slot.servings);
      totalCost += bd.totalCost;
      ebtCost += bd.ebtCost;
      totalServings += slot.servings;
    }
    return {
      totalCost,
      ebtCost,
      totalServings,
      costPerServing: totalServings > 0 ? totalCost / totalServings : 0,
      groceryCount: compiledItems.length,
    };
  }, [compiledItems.length, recipeMap, slots]);

  const shiftWeek = (deltaDays: number) => {
    const raw = weekId.replace('week_', '');
    const d = new Date(`${raw}T00:00:00`);
    if (Number.isNaN(d.getTime())) return;
    d.setDate(d.getDate() + deltaDays);
    setWeekId(`week_${d.toISOString().slice(0, 10)}`);
  };

  const handleDropCell = async (dayIndex: number, mealType: MealType) => {
    setDropHighlight(null);
    if (!dragPayload) return;
    if (dragPayload.kind === 'recipe') {
      await addMealSlot({
        dayIndex,
        mealType,
        recipeId: dragPayload.recipeId,
        servings: profile.familySize,
      });
    } else {
      await moveMealSlot(dragPayload.slotId, dayIndex, mealType);
    }
    setDragPayload(null);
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
    showToast('Downloaded .ics calendar & meal prep reminders.');
  };

  return (
    <div className="space-y-6">
      {/* Meal Mama Kitchen Overview */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
            Meal Mama&apos;s Weekly Kitchen Plan
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Cooking for <span className="font-mono font-semibold text-stone-700 dark:text-stone-200">{profile.familySize}</span>{' '}
            {profile.familySize === 1 ? 'person' : 'people'} · Batch prep on{' '}
            <span className="font-medium text-stone-700 dark:text-stone-200">
              {profile.prepReminderDay} at {profile.prepReminderTime}
            </span>
            {profile.dietaryRestrictions.length > 0 && (
              <>
                {' '}
                · Dietary: <span className="text-stone-700 dark:text-stone-200">{profile.dietaryRestrictions.join(', ')}</span>
              </>
            )}
          </p>
        </div>
        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 font-mono">
          EBT Monthly Budget: ${profile.ebtMonthlyBudget.toFixed(0)}
        </span>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Weekly Food Estimate
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900 dark:text-stone-100">
            ${weeklyMetrics.totalCost.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 font-mono">
            ${weeklyMetrics.costPerServing.toFixed(2)} / serving · {weeklyMetrics.totalServings} servings
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            EBT SNAP Eligible Share
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            ${weeklyMetrics.ebtCost.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 font-mono">
            {weeklyMetrics.totalCost > 0
              ? `${Math.round((weeklyMetrics.ebtCost / weeklyMetrics.totalCost) * 100)}% of weekly meals`
              : '0% scheduled'}
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Auto-Compiled Groceries
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-stone-900 dark:text-stone-100">
            {weeklyMetrics.groceryCount} items
          </p>
          <button
            onClick={onGoToGrocery}
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            <ShoppingBasket className="w-3.5 h-3.5" />
            Open Checklist
          </button>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Week Schedule
            </span>
            <span className="font-mono text-xs text-stone-600 dark:text-stone-300">
              {weekId.replace('week_', '')}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button
              onClick={() => shiftWeek(-7)}
              aria-label="Previous week"
              className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => shiftWeek(7)}
              aria-label="Next week"
              className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={handleSyncICS}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
            >
              <CalendarPlus className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              Sync Reminders (.ics)
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Draggable Recipe Drawer + 7-Day Calendar Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Draggable Recipe Palette */}
        <section className="xl:col-span-3 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-semibold text-base text-stone-900 dark:text-stone-100">
              Drag Meals to Calendar
            </h2>
            <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
              {profile.familySize} srv default
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -transtone-y-1/2" />
            <input
              type="text"
              value={paletteSearch}
              onChange={(e) => setPaletteSearch(e.target.value)}
              placeholder="Filter recipes..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-lg">
            <button
              onClick={() => setPaletteFilter('all')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                paletteFilter === 'all'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              All ({recipes.length})
            </button>
            <button
              onClick={() => setPaletteFilter('favorites')}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                paletteFilter === 'favorites'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              Favorites ({profile.favoriteRecipeIds.length})
            </button>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {filteredPalette.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 py-6 text-center">
                No matching recipes found.
              </p>
            ) : (
              filteredPalette.map((recipe) => {
                const bd = getRecipeCostBreakdown(recipe, profile.familySize);
                const conflicts = getDietaryConflicts(recipe, profile.dietaryRestrictions);
                return (
                  <div
                    key={recipe.id}
                    draggable
                    onDragStart={() => setDragPayload({ kind: 'recipe', recipeId: recipe.id })}
                    onDragEnd={() => {
                      setDragPayload(null);
                      setDropHighlight(null);
                    }}
                    className="group cursor-grab active:cursor-grabbing rounded-lg border border-stone-200 dark:border-stone-800 p-3 bg-stone-50/70 dark:bg-stone-800/50 hover:border-emerald-600 dark:hover:border-emerald-500 transition-colors"
                  >
                    <div className="flex items-start gap-2">
                      <GripVertical className="w-4 h-4 text-stone-400 mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <button
                          onClick={() => onInspectRecipe(recipe, profile.familySize)}
                          className="text-left text-xs font-semibold text-stone-900 dark:text-stone-100 hover:text-emerald-700 dark:hover:text-emerald-400 line-clamp-2"
                        >
                          {recipe.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                          <span className="capitalize">{recipe.mealType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">${bd.costPerServing.toFixed(2)}/srv</span>
                          <span aria-hidden="true">·</span>
                          <span className={bd.isFullyEbt ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-amber-700 dark:text-amber-400'}>
                            {bd.ebtSharePercent}% EBT
                          </span>
                        </div>
                        {conflicts.length > 0 && (
                          <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            Missing: {conflicts.join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* 7-Day Calendar Grid */}
        <section className="xl:col-span-9 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Drag any recipe card onto a day cell, drag scheduled meals between days, or click <strong className="text-stone-700 dark:text-stone-200">+ Assign</strong>.
            </p>
            {slots.length > 0 && (
              <button
                onClick={() => void clearWeekSlots()}
                className="text-xs font-medium text-stone-500 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400 transition-colors"
              >
                Clear Week
              </button>
            )}
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[840px] bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
              {/* Day Headers */}
              <div className="grid grid-cols-7 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/80">
                {DAY_NAMES.map((day, dayIndex) => {
                  const daySlots = slots.filter((s) => s.dayIndex === dayIndex);
                  const dayCalories = daySlots.reduce((sum, s) => {
                    const r = recipeMap.get(s.recipeId);
                    return sum + (r ? r.caloriesPerServing : 0);
                  }, 0);
                  return (
                    <div
                      key={day}
                      className="px-3 py-2.5 border-r last:border-r-0 border-stone-200 dark:border-stone-800"
                    >
                      <p className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        <span className="hidden 2xl:inline">{day}</span>
                        <span className="2xl:hidden">{SHORT_DAY_NAMES[dayIndex]}</span>
                      </p>
                      <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400 mt-0.5">
                        {daySlots.length} meals · {dayCalories} kcal/srv
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Meal Rows */}
              {MEAL_SLOTS.map((mealRow) => (
                <div
                  key={mealRow.type}
                  className="grid grid-cols-7 border-b last:border-b-0 border-stone-200 dark:border-stone-800"
                >
                  {DAY_NAMES.map((day, dayIndex) => {
                    const cellKey = `${dayIndex}_${mealRow.type}`;
                    const cellSlots = slots.filter(
                      (s) => s.dayIndex === dayIndex && s.mealType === mealRow.type,
                    );
                    const isOver = dropHighlight === cellKey;

                    return (
                      <div
                        key={cellKey}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropHighlight !== cellKey) setDropHighlight(cellKey);
                        }}
                        onDragLeave={() => {
                          if (dropHighlight === cellKey) setDropHighlight(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          void handleDropCell(dayIndex, mealRow.type);
                        }}
                        className={`min-h-[126px] p-2 border-r last:border-r-0 border-stone-200 dark:border-stone-800 flex flex-col justify-between gap-2 transition-colors ${
                          isOver ? 'bg-emerald-50 dark:bg-emerald-950/50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-medium text-stone-400 dark:text-stone-500">
                            {mealRow.label}
                          </span>
                          <button
                            onClick={() => setQuickAssignTarget({ dayIndex, mealType: mealRow.type })}
                            aria-label={`Assign ${mealRow.label} on ${day}`}
                            className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-0.5"
                          >
                            <Plus className="w-3 h-3" />
                            Assign
                          </button>
                        </div>

                        <div className="space-y-1.5 flex-1">
                          {cellSlots.map((slot) => {
                            const recipe = recipeMap.get(slot.recipeId);
                            if (!recipe) return null;
                            const bd = getRecipeCostBreakdown(recipe, slot.servings);
                            const conflicts = getDietaryConflicts(recipe, profile.dietaryRestrictions);

                            return (
                              <div
                                key={slot.id}
                                draggable
                                onDragStart={() => setDragPayload({ kind: 'slot', slotId: slot.id })}
                                onDragEnd={() => {
                                  setDragPayload(null);
                                  setDropHighlight(null);
                                }}
                                className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/80 p-2 space-y-1.5 cursor-grab active:cursor-grabbing"
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <button
                                    onClick={() => onInspectRecipe(recipe, slot.servings)}
                                    className="text-left text-[11px] font-semibold text-stone-900 dark:text-stone-100 hover:text-emerald-700 dark:hover:text-emerald-400 line-clamp-2 leading-snug"
                                  >
                                    {recipe.title}
                                  </button>
                                  <button
                                    onClick={() => void removeMealSlot(slot.id)}
                                    aria-label={`Remove ${recipe.title}`}
                                    className="p-0.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>

                                {conflicts.length > 0 && (
                                  <p className="text-[10px] text-amber-700 dark:text-amber-400 flex items-center gap-1">
                                    <AlertTriangle className="w-3 h-3 shrink-0" />
                                    Dietary alert
                                  </p>
                                )}

                                <div className="flex items-center justify-between gap-1 pt-0.5">
                                  <div className="inline-flex items-center border border-stone-200 dark:border-stone-700 rounded bg-white dark:bg-stone-900">
                                    <button
                                      onClick={() => void updateSlotServings(slot.id, slot.servings - 1)}
                                      aria-label="Decrease servings"
                                      className="p-1 text-stone-500 hover:text-stone-900 dark:hover:text-white"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="px-1.5 font-mono text-[10px] font-semibold text-stone-800 dark:text-stone-200">
                                      {slot.servings}s
                                    </span>
                                    <button
                                      onClick={() => void updateSlotServings(slot.id, slot.servings + 1)}
                                      aria-label="Increase servings"
                                      className="p-1 text-stone-500 hover:text-stone-900 dark:hover:text-white"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => {
                                        setReminderEditSlotId(slot.id);
                                        setReminderDraft(slot.reminderTime || '17:30');
                                      }}
                                      aria-label="Set meal reminder time"
                                      className={`p-1 rounded transition-colors ${
                                        slot.reminderTime
                                          ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60'
                                          : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200'
                                      }`}
                                    >
                                      <Bell className="w-3 h-3" />
                                    </button>
                                    <span className="font-mono text-[10px] text-stone-500 dark:text-stone-400">
                                      ${bd.totalCost.toFixed(0)}
                                    </span>
                                  </div>
                                </div>
                                {slot.reminderTime && (
                                  <p className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                                    <Clock className="w-2.5 h-2.5" />
                                    Alert {slot.reminderTime}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Quick Assign Modal */}
      {quickAssignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-stone-900 dark:text-stone-100">
                Assign {DAY_NAMES[quickAssignTarget.dayIndex]} {quickAssignTarget.mealType}
              </h3>
              <button
                onClick={() => setQuickAssignTarget(null)}
                className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-stone-200 dark:divide-stone-800">
              {recipes.map((r) => (
                <button
                  key={r.id}
                  onClick={async () => {
                    await addMealSlot({
                      dayIndex: quickAssignTarget.dayIndex,
                      mealType: quickAssignTarget.mealType,
                      recipeId: r.id,
                      servings: profile.familySize,
                    });
                    setQuickAssignTarget(null);
                  }}
                  className="w-full py-2.5 px-2 text-left hover:bg-stone-50 dark:hover:bg-stone-800/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                      {r.title}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 capitalize">
                      {r.mealType} · {r.prepMinutes + r.cookMinutes} min
                    </p>
                  </div>
                  <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 shrink-0">
                    +{profile.familySize} srv
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Meal Reminder Time Modal */}
      {reminderEditSlotId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xs bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-5 space-y-4">
            <h3 className="font-display font-semibold text-base text-stone-900 dark:text-stone-100">
              Set Prep Push Reminder
            </h3>
            <input
              type="time"
              value={reminderDraft}
              onChange={(e) => setReminderDraft(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 font-mono text-sm"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={async () => {
                  await updateSlotReminder(reminderEditSlotId, undefined);
                  setReminderEditSlotId(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-300 hover:underline"
              >
                Clear
              </button>
              <button
                onClick={() => setReminderEditSlotId(null)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await updateSlotReminder(reminderEditSlotId, reminderDraft);
                  setReminderEditSlotId(null);
                }}
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
              >
                Save Alert
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
