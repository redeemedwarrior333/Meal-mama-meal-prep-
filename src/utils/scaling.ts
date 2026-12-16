import { STORES } from '../data/seedData';
import type {
  CompiledGroceryItem,
  CustomGroceryItem,
  DietaryRestriction,
  GroceryCategory,
  Recipe,
  ScheduledMealSlot,
  StoreDeal,
  StoreId,
} from '../types';

export const GROCERY_CATEGORY_ORDER: GroceryCategory[] = [
  'Produce',
  'Meat & Seafood',
  'Dairy & Eggs',
  'Pantry & Grains',
  'Frozen',
  'Bakery',
  'Spices & Oils',
  'Beverages & Other',
];

const FRACTION_MAP: Array<[number, string]> = [
  [0.125, '⅛'],
  [0.25, '¼'],
  [0.333, '⅓'],
  [0.375, '⅜'],
  [0.5, '½'],
  [0.625, '⅝'],
  [0.667, '⅔'],
  [0.75, '¾'],
  [0.875, '⅞'],
];

export function formatScaledAmount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  const whole = Math.floor(value);
  const remainder = value - whole;

  if (remainder < 0.06) {
    return `${whole || 1}`;
  }
  if (remainder > 0.94) {
    return `${whole + 1}`;
  }

  for (const [dec, glyph] of FRACTION_MAP) {
    if (Math.abs(remainder - dec) <= 0.045) {
      return whole > 0 ? `${whole} ${glyph}` : glyph;
    }
  }

  return Number(value.toFixed(2)).toString();
}

export function getRecipeCostBreakdown(recipe: Recipe, targetServings?: number) {
  const servings = targetServings ?? recipe.baseServings;
  const factor = servings / Math.max(1, recipe.baseServings);

  let totalCost = 0;
  let ebtCost = 0;
  let nonEbtCost = 0;
  let ebtIngredientCount = 0;

  for (const ing of recipe.ingredients) {
    const scaledCost = ing.estimatedCost * factor;
    totalCost += scaledCost;
    if (ing.ebtEligible) {
      ebtCost += scaledCost;
      ebtIngredientCount += 1;
    } else {
      nonEbtCost += scaledCost;
    }
  }

  const ebtSharePercent = totalCost > 0 ? Math.round((ebtCost / totalCost) * 100) : 100;

  return {
    servings,
    factor,
    totalCost,
    ebtCost,
    nonEbtCost,
    costPerServing: totalCost / Math.max(1, servings),
    ebtIngredientCount,
    totalIngredients: recipe.ingredients.length,
    ebtSharePercent,
    isFullyEbt: nonEbtCost < 0.001,
  };
}

export function getDietaryConflicts(
  recipe: Recipe,
  householdRestrictions: DietaryRestriction[],
): DietaryRestriction[] {
  if (householdRestrictions.length === 0) return [];
  return householdRestrictions.filter((req) => !recipe.dietaryTags.includes(req));
}

export function compileGroceryList(
  slots: ScheduledMealSlot[],
  recipes: Recipe[],
  customItems: CustomGroceryItem[],
  deals: StoreDeal[],
  clippedDealIds: string[],
  selectedStoreId: StoreId,
): CompiledGroceryItem[] {
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const aggregated = new Map<string, CompiledGroceryItem>();
  const storeInfo = STORES.find((s) => s.id === selectedStoreId) ?? STORES[0];

  for (const slot of slots) {
    const recipe = recipeMap.get(slot.recipeId);
    if (!recipe) continue;
    const factor = slot.servings / Math.max(1, recipe.baseServings);

    for (const ing of recipe.ingredients) {
      const normalizedName = ing.name.trim().toLowerCase();
      const normalizedUnit = ing.unit.trim().toLowerCase();
      const key = `${normalizedName}__${normalizedUnit}__${ing.ebtEligible ? 'ebt' : 'nonebt'}`;

      const scaledAmount = ing.amount * factor;
      const scaledCost = ing.estimatedCost * factor;

      const existing = aggregated.get(key);
      if (existing) {
        existing.amount += scaledAmount;
        existing.estimatedCost += scaledCost;
        if (!existing.sourceRecipes.includes(recipe.title)) {
          existing.sourceRecipes.push(recipe.title);
        }
      } else {
        aggregated.set(key, {
          key,
          name: ing.name.trim(),
          amount: scaledAmount,
          unit: ing.unit.trim(),
          category: ing.category,
          estimatedCost: scaledCost,
          ebtEligible: ing.ebtEligible,
          sourceRecipes: [recipe.title],
          matchedDeals: [],
          bestStoreCost: scaledCost * storeInfo.priceMultiplier,
        });
      }
    }
  }

  for (const custom of customItems) {
    const key = `custom__${custom.id}`;
    aggregated.set(key, {
      key,
      name: custom.name,
      amount: custom.amount,
      unit: custom.unit,
      category: custom.category,
      estimatedCost: custom.estimatedCost,
      ebtEligible: custom.ebtEligible,
      sourceRecipes: ['Custom Pantry Item'],
      isCustom: true,
      customId: custom.id,
      matchedDeals: [],
      bestStoreCost: custom.estimatedCost * storeInfo.priceMultiplier,
    });
  }

  const activeDeals = deals.filter(
    (d) => d.storeId === selectedStoreId && (clippedDealIds.includes(d.id) || d.dealType !== 'coupon'),
  );

  const result: CompiledGroceryItem[] = Array.from(aggregated.values()).map((item) => {
    const lowerName = item.name.toLowerCase();
    const matched = activeDeals.filter((d) => {
      if (d.itemKeyword === 'all_produce') {
        return item.category === 'Produce' && item.ebtEligible;
      }
      return lowerName.includes(d.itemKeyword.toLowerCase());
    });

    const baseStorePrice = item.estimatedCost * storeInfo.priceMultiplier;
    const itemCouponSavings = matched
      .filter((d) => d.itemKeyword !== 'all_produce')
      .reduce((sum, d) => sum + Math.min(baseStorePrice * 0.65, d.savingsAmount), 0);

    return {
      ...item,
      matchedDeals: matched,
      bestStoreCost: Math.max(0, baseStorePrice - itemCouponSavings),
    };
  });

  result.sort((a, b) => {
    const catDiff = GROCERY_CATEGORY_ORDER.indexOf(a.category) - GROCERY_CATEGORY_ORDER.indexOf(b.category);
    if (catDiff !== 0) return catDiff;
    return a.name.localeCompare(b.name);
  });

  return result;
}

export interface StoreComparisonSummary {
  storeId: StoreId;
  storeName: string;
  baselineTotal: number;
  storeSubtotal: number;
  couponSavings: number;
  ebtDoubleUpSavings: number;
  ebtCoveredTotal: number;
  nonEbtOutOfPocket: number;
  finalNetCost: number;
  totalSavings: number;
  matchedDealCount: number;
  doubleUpFoodBucks: boolean;
}

export function calculateStoreComparison(
  slots: ScheduledMealSlot[],
  recipes: Recipe[],
  customItems: CustomGroceryItem[],
  deals: StoreDeal[],
  clippedDealIds: string[],
): StoreComparisonSummary[] {
  return STORES.map((store) => {
    const items = compileGroceryList(slots, recipes, customItems, deals, clippedDealIds, store.id);
    let baselineTotal = 0;
    let storeSubtotal = 0;
    let afterCouponTotal = 0;
    let ebtProduceCost = 0;
    let ebtOtherCost = 0;
    let nonEbtCost = 0;
    let matchedDealCount = 0;

    for (const item of items) {
      baselineTotal += item.estimatedCost;
      const storeBase = item.estimatedCost * store.priceMultiplier;
      storeSubtotal += storeBase;
      afterCouponTotal += item.bestStoreCost;
      if (item.matchedDeals.length > 0) matchedDealCount += 1;

      if (item.ebtEligible) {
        if (item.category === 'Produce') {
          ebtProduceCost += item.bestStoreCost;
        } else {
          ebtOtherCost += item.bestStoreCost;
        }
      } else {
        nonEbtCost += item.bestStoreCost;
      }
    }

    const couponSavings = Math.max(0, storeSubtotal - afterCouponTotal);
    const ebtDoubleUpSavings = store.doubleUpFoodBucks
      ? Math.min(store.doubleUpCapUsd, ebtProduceCost * 0.5)
      : 0;
    const ebtCoveredTotal = Math.max(0, ebtProduceCost - ebtDoubleUpSavings + ebtOtherCost);
    const finalNetCost = ebtCoveredTotal + nonEbtCost;
    const totalSavings = Math.max(0, baselineTotal - finalNetCost);

    return {
      storeId: store.id,
      storeName: store.name,
      baselineTotal,
      storeSubtotal,
      couponSavings,
      ebtDoubleUpSavings,
      ebtCoveredTotal,
      nonEbtOutOfPocket: nonEbtCost,
      finalNetCost,
      totalSavings,
      matchedDealCount,
      doubleUpFoodBucks: store.doubleUpFoodBucks,
    };
  }).sort((a, b) => a.finalNetCost - b.finalNetCost);
}
