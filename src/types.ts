export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type GroceryCategory =
  | 'Produce'
  | 'Meat & Seafood'
  | 'Dairy & Eggs'
  | 'Pantry & Grains'
  | 'Frozen'
  | 'Bakery'
  | 'Spices & Oils'
  | 'Beverages & Other';

export type DietaryRestriction =
  | 'Vegetarian'
  | 'Vegan'
  | 'Gluten-Free'
  | 'Dairy-Free'
  | 'Nut-Free'
  | 'Keto'
  | 'Halal'
  | 'High-Protein'
  | 'Low-Sodium';

export type SubscriptionTier = 'free' | 'premium';
export type BillingCycle = 'monthly' | 'annual';
export type StoreId = 'aldi' | 'kroger' | 'walmart' | 'trader_joes' | 'target' | 'whole_foods';

export interface Ingredient {
  id: string;
  name: string;
  amount: number;
  unit: string;
  category: GroceryCategory;
  estimatedCost: number; // cost for the baseServings amount in USD
  ebtEligible: boolean;
}

export interface Recipe {
  id: string;
  ownerId: string;
  isPublic: boolean;
  title: string;
  description: string;
  mealType: MealType;
  prepMinutes: number;
  cookMinutes: number;
  baseServings: number;
  imageUrl?: string;
  accentColor?: string;
  dietaryTags: DietaryRestriction[];
  ingredients: Ingredient[];
  steps: string[];
  caloriesPerServing: number;
  proteinGrams: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ScheduledMealSlot {
  id: string;
  dayIndex: number; // 0 (Mon) - 6 (Sun)
  mealType: MealType;
  recipeId: string;
  servings: number;
  reminderTime?: string; // HH:mm
  prepNote?: string;
}

export interface CustomGroceryItem {
  id: string;
  name: string;
  amount: number;
  unit: string;
  category: GroceryCategory;
  estimatedCost: number;
  ebtEligible: boolean;
}

export interface CompiledGroceryItem {
  key: string;
  name: string;
  amount: number;
  unit: string;
  category: GroceryCategory;
  estimatedCost: number;
  ebtEligible: boolean;
  sourceRecipes: string[];
  isCustom?: boolean;
  customId?: string;
  matchedDeals: StoreDeal[];
  bestStoreCost: number;
}

export interface StoreInfo {
  id: StoreId;
  name: string;
  priceMultiplier: number; // relative to baseline US average
  acceptsEbt: boolean;
  doubleUpFoodBucks: boolean; // 2x match on SNAP produce up to cap
  doubleUpCapUsd: number;
  ebtDeliveryAvailable: boolean;
  weeklyCircularNote: string;
}

export interface StoreDeal {
  id: string;
  storeId: StoreId;
  title: string;
  itemKeyword: string; // matches ingredient names case-insensitively
  category: GroceryCategory | 'All Produce';
  discountText: string;
  savingsAmount: number; // USD saved per matched item or cart threshold
  dealType: 'weekly_deal' | 'coupon' | 'ebt_match';
  ebtEligible: boolean;
  doubleUpEligible: boolean;
  couponCode?: string;
  expiresAt: string;
  isCustom?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  role: 'member' | 'owner';
  subscriptionTier: SubscriptionTier;
  billingCycle: BillingCycle;
  familySize: number;
  dietaryRestrictions: DietaryRestriction[];
  ebtMonthlyBudget: number;
  favoriteRecipeIds: string[];
  clippedCouponIds: string[];
  preferredStoreId: StoreId;
  remindersEnabled: boolean;
  prepReminderDay: string;
  prepReminderTime: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnalyticsEventRecord {
  id: string;
  userId: string;
  eventType:
    | 'plan_updated'
    | 'recipe_created'
    | 'pdf_exported'
    | 'ics_synced'
    | 'tier_upgraded'
    | 'coupon_clipped';
  tier: SubscriptionTier;
  ebtSavingsUsd?: number;
  createdAt?: unknown;
}

export type AppView = 'calendar' | 'recipes' | 'grocery' | 'deals' | 'profile' | 'owner';
