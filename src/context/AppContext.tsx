import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_WEEK_SLOTS, SEED_DEALS, SEED_RECIPES } from '../data/seedData';
import type {
  AnalyticsEventRecord,
  BillingCycle,
  CustomGroceryItem,
  Recipe,
  ScheduledMealSlot,
  StoreDeal,
  StoreId,
  SubscriptionTier,
  UserProfile,
} from '../types';
import { dispatchMealNotification } from '../utils/exportAndSync';

export const OWNER_EMAIL = 'godsredeemedwarrior@gmail.com';
export const MAX_FREE_CUSTOM_RECIPES = 8;

const STORAGE_KEYS = {
  theme: 'll_theme',
  profile: 'll_guest_profile_v1',
  recipes: 'll_custom_recipes_v1',
  slots: 'll_week_slots_v1',
  checked: 'll_checked_keys_v1',
  customGrocery: 'll_custom_grocery_v1',
  customDeals: 'll_custom_deals_v1',
  selectedStore: 'll_selected_store_v1',
  weekId: 'll_active_week_v1',
};

const GUEST_PROFILE: UserProfile = {
  uid: 'guest_local',
  email: 'guest@local.device',
  displayName: 'Local Planner',
  role: 'member',
  subscriptionTier: 'free',
  billingCycle: 'monthly',
  familySize: 4,
  dietaryRestrictions: [],
  ebtMonthlyBudget: 320,
  favoriteRecipeIds: ['rec_harvest_bowl', 'rec_herb_salmon'],
  clippedCouponIds: ['deal_kroger_doubleup', 'deal_aldi_salmon'],
  preferredStoreId: 'kroger',
  remindersEnabled: false,
  prepReminderDay: 'Sunday',
  prepReminderTime: '14:00',
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

function getCurrentMondayIso(): string {
  const now = new Date();
  const diff = (now.getDay() + 6) % 7;
  const mon = new Date(now);
  mon.setDate(now.getDate() - diff);
  return mon.toISOString().slice(0, 10);
}

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile;
  isOwner: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  recipes: Recipe[];
  customRecipeCount: number;
  weekId: string;
  setWeekId: (weekId: string) => void;
  slots: ScheduledMealSlot[];
  checkedKeys: string[];
  customGroceryItems: CustomGroceryItem[];
  deals: StoreDeal[];
  selectedStoreId: StoreId;
  setSelectedStoreId: (id: StoreId) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  toggleFavorite: (recipeId: string) => Promise<void>;
  addCustomRecipe: (recipe: Omit<Recipe, 'id' | 'ownerId' | 'isPublic'>) => Promise<{ ok: boolean; reason?: string }>;
  deleteCustomRecipe: (recipeId: string) => Promise<void>;
  addMealSlot: (slot: Omit<ScheduledMealSlot, 'id'>) => Promise<void>;
  moveMealSlot: (slotId: string, newDayIndex: number, newMealType: ScheduledMealSlot['mealType']) => Promise<void>;
  updateSlotServings: (slotId: string, servings: number) => Promise<void>;
  updateSlotReminder: (slotId: string, reminderTime?: string) => Promise<void>;
  removeMealSlot: (slotId: string) => Promise<void>;
  clearWeekSlots: () => Promise<void>;
  toggleGroceryChecked: (key: string) => Promise<void>;
  addCustomGroceryItem: (item: Omit<CustomGroceryItem, 'id'>) => Promise<void>;
  removeCustomGroceryItem: (id: string) => Promise<void>;
  clearCheckedGroceryItems: () => Promise<void>;
  toggleClipDeal: (dealId: string) => Promise<void>;
  addCustomDeal: (deal: Omit<StoreDeal, 'id' | 'isCustom'>) => Promise<void>;
  updatePreferences: (patch: Partial<Pick<UserProfile, 'familySize' | 'dietaryRestrictions' | 'ebtMonthlyBudget' | 'preferredStoreId' | 'remindersEnabled' | 'prepReminderDay' | 'prepReminderTime' | 'displayName'>>) => Promise<void>;
  updateSubscription: (tier: SubscriptionTier, billingCycle: BillingCycle) => Promise<void>;
  logAnalyticsEvent: (eventType: AnalyticsEventRecord['eventType'], ebtSavingsUsd?: number) => Promise<void>;
  sendTestReminder: () => Promise<boolean>;
  loadOwnerDashboardData: () => Promise<{ users: UserProfile[]; events: AnalyticsEventRecord[] }>;
  adminUpdateUserTier: (targetUid: string, tier: SubscriptionTier) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark' || saved === 'light') return saved;
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });

  const [profile, setProfile] = useState<UserProfile>(() =>
    readLS<UserProfile>(STORAGE_KEYS.profile, GUEST_PROFILE),
  );
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>(() =>
    readLS<Recipe[]>(STORAGE_KEYS.recipes, []),
  );
  const [weekId, setWeekIdState] = useState<string>(() =>
    readLS<string>(STORAGE_KEYS.weekId, `week_${getCurrentMondayIso()}`),
  );
  const [slots, setSlots] = useState<ScheduledMealSlot[]>(() =>
    readLS<ScheduledMealSlot[]>(STORAGE_KEYS.slots, DEFAULT_WEEK_SLOTS),
  );
  const [checkedKeys, setCheckedKeys] = useState<string[]>(() =>
    readLS<string[]>(STORAGE_KEYS.checked, []),
  );
  const [customGroceryItems, setCustomGroceryItems] = useState<CustomGroceryItem[]>(() =>
    readLS<CustomGroceryItem[]>(STORAGE_KEYS.customGrocery, []),
  );
  const [customDeals, setCustomDeals] = useState<StoreDeal[]>(() =>
    readLS<StoreDeal[]>(STORAGE_KEYS.customDeals, []),
  );
  const [selectedStoreId, setSelectedStoreIdState] = useState<StoreId>(() =>
    readLS<StoreId>(STORAGE_KEYS.selectedStore, 'kroger'),
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3600);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      localStorage.setItem(STORAGE_KEYS.theme, next);
      return next;
    });
  }, []);

  const isOwner = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === OWNER_EMAIL.toLowerCase(),
  );

  // Persist local offline mirror whenever state changes
  useEffect(() => {
    if (!firebaseUser) writeLS(STORAGE_KEYS.profile, profile);
  }, [profile, firebaseUser]);

  useEffect(() => {
    writeLS(STORAGE_KEYS.recipes, customRecipes);
  }, [customRecipes]);

  useEffect(() => {
    writeLS(STORAGE_KEYS.slots, slots);
  }, [slots]);

  useEffect(() => {
    writeLS(STORAGE_KEYS.checked, checkedKeys);
  }, [checkedKeys]);

  useEffect(() => {
    writeLS(STORAGE_KEYS.customGrocery, customGroceryItems);
  }, [customGroceryItems]);

  useEffect(() => {
    writeLS(STORAGE_KEYS.customDeals, customDeals);
  }, [customDeals]);

  useEffect(() => {
    writeLS(STORAGE_KEYS.selectedStore, selectedStoreId);
  }, [selectedStoreId]);

  useEffect(() => {
    writeLS(STORAGE_KEYS.weekId, weekId);
  }, [weekId]);

  // Sync Firebase Auth & hydrate user documents
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(readLS<UserProfile>(STORAGE_KEYS.profile, GUEST_PROFILE));
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);

        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile(data);
          setSelectedStoreIdState(data.preferredStoreId || 'kroger');
        } else {
          const initialRole: 'member' | 'owner' =
            user.email?.toLowerCase() === OWNER_EMAIL.toLowerCase() && user.emailVerified
              ? 'owner'
              : 'member';
          const newProfile: UserProfile = {
            uid: user.uid,
            email: user.email || `${user.uid}@user.local`,
            displayName: user.displayName || 'Meal Planner',
            photoUrl: user.photoURL || '',
            role: initialRole,
            subscriptionTier: initialRole === 'owner' ? 'premium' : 'free',
            billingCycle: 'monthly',
            familySize: profile.familySize || 4,
            dietaryRestrictions: profile.dietaryRestrictions || [],
            ebtMonthlyBudget: profile.ebtMonthlyBudget || 320,
            favoriteRecipeIds: profile.favoriteRecipeIds || ['rec_harvest_bowl'],
            clippedCouponIds: profile.clippedCouponIds || ['deal_kroger_doubleup'],
            preferredStoreId: selectedStoreId,
            remindersEnabled: profile.remindersEnabled || false,
            prepReminderDay: profile.prepReminderDay || 'Sunday',
            prepReminderTime: profile.prepReminderTime || '14:00',
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(newProfile);
        }

        // Load user's custom recipes
        const recipesQ = query(
          collection(db, 'recipes'),
          where('ownerId', '==', user.uid),
          limit(60),
        );
        const recipeSnaps = await getDocs(recipesQ);
        const loadedRecipes = recipeSnaps.docs.map((d) => d.data() as Recipe);
        if (loadedRecipes.length > 0) {
          setCustomRecipes(loadedRecipes);
        }

        // Load active meal plan
        const planRef = doc(db, 'users', user.uid, 'mealPlans', weekId);
        const planSnap = await getDoc(planRef);
        if (planSnap.exists()) {
          const planData = planSnap.data() as { slots: ScheduledMealSlot[] };
          setSlots(planData.slots || []);
        }

        // Load active grocery state
        const groceryRef = doc(db, 'users', user.uid, 'groceryStates', weekId);
        const grocerySnap = await getDoc(groceryRef);
        if (grocerySnap.exists()) {
          const gData = grocerySnap.data() as {
            checkedKeys: string[];
            customItems: CustomGroceryItem[];
            selectedStoreId?: StoreId;
          };
          setCheckedKeys(gData.checkedKeys || []);
          setCustomGroceryItems(gData.customItems || []);
          if (gData.selectedStoreId) setSelectedStoreIdState(gData.selectedStoreId);
        }

        // Load custom deals
        const dealsSnap = await getDocs(query(collection(db, 'users', user.uid, 'customDeals'), limit(30)));
        if (!dealsSnap.empty) {
          setCustomDeals(dealsSnap.docs.map((d) => ({ ...(d.data() as StoreDeal), isCustom: true })));
        }
      } catch (err) {
        console.error('Auth hydration notice:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekId]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    showToast('Signed in and synced with your cloud profile.');
  }, [showToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    showToast('Signed out. Local offline workspace preserved.');
  }, [showToast]);

  const persistProfilePatch = useCallback(
    async (patch: Partial<UserProfile>) => {
      setProfile((prev) => ({ ...prev, ...patch }));
      if (!firebaseUser) return;
      const ref = doc(db, 'users', firebaseUser.uid);
      try {
        await updateDoc(ref, {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser],
  );

  const persistMealPlan = useCallback(
    async (nextSlots: ScheduledMealSlot[], targetWeekId = weekId) => {
      if (!firebaseUser) return;
      const path = `users/${firebaseUser.uid}/mealPlans/${targetWeekId}`;
      const ref = doc(db, 'users', firebaseUser.uid, 'mealPlans', targetWeekId);
      const weekStart = targetWeekId.replace('week_', '');
      try {
        await setDoc(
          ref,
          {
            id: targetWeekId,
            userId: firebaseUser.uid,
            weekStart,
            slots: nextSlots.slice(0, 60),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [firebaseUser, weekId],
  );

  const persistGroceryState = useCallback(
    async (nextChecked: string[], nextCustom: CustomGroceryItem[], nextStore: StoreId) => {
      if (!firebaseUser) return;
      const path = `users/${firebaseUser.uid}/groceryStates/${weekId}`;
      const ref = doc(db, 'users', firebaseUser.uid, 'groceryStates', weekId);
      try {
        await setDoc(
          ref,
          {
            id: weekId,
            userId: firebaseUser.uid,
            checkedKeys: nextChecked.slice(0, 200),
            customItems: nextCustom.slice(0, 80),
            selectedStoreId: nextStore,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [firebaseUser, weekId],
  );

  const logAnalyticsEvent = useCallback(
    async (eventType: AnalyticsEventRecord['eventType'], ebtSavingsUsd = 0) => {
      if (!firebaseUser) return;
      const id = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        await setDoc(doc(db, 'analyticsEvents', id), {
          id,
          userId: firebaseUser.uid,
          eventType,
          tier: profile.subscriptionTier,
          ebtSavingsUsd: Number(ebtSavingsUsd.toFixed(2)),
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking telemetry
      }
    },
    [firebaseUser, profile.subscriptionTier],
  );

  const setWeekId = useCallback(
    (nextWeekId: string) => {
      if (profile.subscriptionTier === 'free' && nextWeekId !== `week_${getCurrentMondayIso()}`) {
        showToast('Multi-week planning templates require Family Chef Premium.');
        return;
      }
      setWeekIdState(nextWeekId);
    },
    [profile.subscriptionTier, showToast],
  );

  const setSelectedStoreId = useCallback(
    (id: StoreId) => {
      setSelectedStoreIdState(id);
      void persistGroceryState(checkedKeys, customGroceryItems, id);
      void persistProfilePatch({ preferredStoreId: id });
    },
    [checkedKeys, customGroceryItems, persistGroceryState, persistProfilePatch],
  );

  const toggleFavorite = useCallback(
    async (recipeId: string) => {
      const exists = profile.favoriteRecipeIds.includes(recipeId);
      const next = exists
        ? profile.favoriteRecipeIds.filter((id) => id !== recipeId)
        : [...profile.favoriteRecipeIds, recipeId].slice(0, 100);
      await persistProfilePatch({ favoriteRecipeIds: next });
      showToast(exists ? 'Removed from favorites.' : 'Saved to favorite recipes.');
    },
    [profile.favoriteRecipeIds, persistProfilePatch, showToast],
  );

  const addCustomRecipe = useCallback(
    async (input: Omit<Recipe, 'id' | 'ownerId' | 'isPublic'>) => {
      if (profile.subscriptionTier === 'free' && customRecipes.length >= MAX_FREE_CUSTOM_RECIPES) {
        return {
          ok: false,
          reason: `Free plan allows up to ${MAX_FREE_CUSTOM_RECIPES} custom recipes. Upgrade to Family Chef Premium for unlimited recipes.`,
        };
      }
      const id = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newRecipe: Recipe = {
        ...input,
        id,
        ownerId: firebaseUser?.uid || 'guest_local',
        isPublic: false,
      };
      setCustomRecipes((prev) => [newRecipe, ...prev]);

      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'recipes', id), {
            ...newRecipe,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          void logAnalyticsEvent('recipe_created');
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `recipes/${id}`);
        }
      }
      showToast(`Added "${newRecipe.title}" to your recipe library.`);
      return { ok: true };
    },
    [customRecipes.length, firebaseUser, logAnalyticsEvent, profile.subscriptionTier, showToast],
  );

  const deleteCustomRecipe = useCallback(
    async (recipeId: string) => {
      setCustomRecipes((prev) => prev.filter((r) => r.id !== recipeId));
      setSlots((prev) => prev.filter((s) => s.recipeId !== recipeId));
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'recipes', recipeId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `recipes/${recipeId}`);
        }
      }
      showToast('Custom recipe deleted.');
    },
    [firebaseUser, showToast],
  );

  const addMealSlot = useCallback(
    async (slot: Omit<ScheduledMealSlot, 'id'>) => {
      const newSlot: ScheduledMealSlot = {
        ...slot,
        id: `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      };
      const next = [...slots, newSlot];
      setSlots(next);
      await persistMealPlan(next);
      void logAnalyticsEvent('plan_updated');
    },
    [logAnalyticsEvent, persistMealPlan, slots],
  );

  const moveMealSlot = useCallback(
    async (slotId: string, newDayIndex: number, newMealType: ScheduledMealSlot['mealType']) => {
      const next = slots.map((s) =>
        s.id === slotId ? { ...s, dayIndex: newDayIndex, mealType: newMealType } : s,
      );
      setSlots(next);
      await persistMealPlan(next);
    },
    [persistMealPlan, slots],
  );

  const updateSlotServings = useCallback(
    async (slotId: string, servings: number) => {
      const clamped = Math.max(1, Math.min(24, servings));
      const next = slots.map((s) => (s.id === slotId ? { ...s, servings: clamped } : s));
      setSlots(next);
      await persistMealPlan(next);
    },
    [persistMealPlan, slots],
  );

  const updateSlotReminder = useCallback(
    async (slotId: string, reminderTime?: string) => {
      const next = slots.map((s) => (s.id === slotId ? { ...s, reminderTime } : s));
      setSlots(next);
      await persistMealPlan(next);
      if (reminderTime) {
        showToast(`Meal reminder set for ${reminderTime}.`);
      }
    },
    [persistMealPlan, showToast, slots],
  );

  const removeMealSlot = useCallback(
    async (slotId: string) => {
      const next = slots.filter((s) => s.id !== slotId);
      setSlots(next);
      await persistMealPlan(next);
    },
    [persistMealPlan, slots],
  );

  const clearWeekSlots = useCallback(async () => {
    setSlots([]);
    await persistMealPlan([]);
    showToast('Cleared weekly calendar.');
  }, [persistMealPlan, showToast]);

  const toggleGroceryChecked = useCallback(
    async (key: string) => {
      const next = checkedKeys.includes(key)
        ? checkedKeys.filter((k) => k !== key)
        : [...checkedKeys, key];
      setCheckedKeys(next);
      await persistGroceryState(next, customGroceryItems, selectedStoreId);
    },
    [checkedKeys, customGroceryItems, persistGroceryState, selectedStoreId],
  );

  const addCustomGroceryItem = useCallback(
    async (item: Omit<CustomGroceryItem, 'id'>) => {
      const nextItem: CustomGroceryItem = {
        ...item,
        id: `cg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      };
      const next = [...customGroceryItems, nextItem];
      setCustomGroceryItems(next);
      await persistGroceryState(checkedKeys, next, selectedStoreId);
      showToast(`Added "${item.name}" to grocery list.`);
    },
    [checkedKeys, customGroceryItems, persistGroceryState, selectedStoreId, showToast],
  );

  const removeCustomGroceryItem = useCallback(
    async (id: string) => {
      const next = customGroceryItems.filter((i) => i.id !== id);
      setCustomGroceryItems(next);
      await persistGroceryState(checkedKeys, next, selectedStoreId);
    },
    [checkedKeys, customGroceryItems, persistGroceryState, selectedStoreId],
  );

  const clearCheckedGroceryItems = useCallback(async () => {
    setCheckedKeys([]);
    await persistGroceryState([], customGroceryItems, selectedStoreId);
    showToast('Unchecked all grocery items.');
  }, [customGroceryItems, persistGroceryState, selectedStoreId, showToast]);

  const toggleClipDeal = useCallback(
    async (dealId: string) => {
      const exists = profile.clippedCouponIds.includes(dealId);
      const next = exists
        ? profile.clippedCouponIds.filter((id) => id !== dealId)
        : [...profile.clippedCouponIds, dealId].slice(0, 100);
      await persistProfilePatch({ clippedCouponIds: next });
      if (!exists) void logAnalyticsEvent('coupon_clipped');
      showToast(exists ? 'Coupon unclipped.' : 'Coupon clipped to your grocery cart.');
    },
    [logAnalyticsEvent, persistProfilePatch, profile.clippedCouponIds, showToast],
  );

  const addCustomDeal = useCallback(
    async (deal: Omit<StoreDeal, 'id' | 'isCustom'>) => {
      const id = `deal_custom_${Date.now()}`;
      const newDeal: StoreDeal = { ...deal, id, isCustom: true };
      setCustomDeals((prev) => [newDeal, ...prev]);

      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid, 'customDeals', id), {
            id,
            userId: firebaseUser.uid,
            storeId: deal.storeId,
            title: deal.title,
            itemKeyword: deal.itemKeyword,
            discountText: deal.discountText,
            savingsAmount: deal.savingsAmount,
            ebtEligible: deal.ebtEligible,
            doubleUpEligible: deal.doubleUpEligible,
            expiresAt: deal.expiresAt,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}/customDeals/${id}`);
        }
      }
      const nextClipped = [...profile.clippedCouponIds, id].slice(0, 100);
      await persistProfilePatch({ clippedCouponIds: nextClipped });
      showToast('Custom store coupon added and clipped.');
    },
    [firebaseUser, persistProfilePatch, profile.clippedCouponIds, showToast],
  );

  const updatePreferences = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          | 'familySize'
          | 'dietaryRestrictions'
          | 'ebtMonthlyBudget'
          | 'preferredStoreId'
          | 'remindersEnabled'
          | 'prepReminderDay'
          | 'prepReminderTime'
          | 'displayName'
        >
      >,
    ) => {
      await persistProfilePatch(patch);
      showToast('Household preferences saved.');
    },
    [persistProfilePatch, showToast],
  );

  const updateSubscription = useCallback(
    async (tier: SubscriptionTier, billingCycle: BillingCycle) => {
      await persistProfilePatch({ subscriptionTier: tier, billingCycle });
      if (tier === 'premium') void logAnalyticsEvent('tier_upgraded');
      showToast(
        tier === 'premium'
          ? 'Upgraded to Family Chef Premium!'
          : 'Switched to Home Cook Free tier.',
      );
    },
    [logAnalyticsEvent, persistProfilePatch, showToast],
  );

  const sendTestReminder = useCallback(async () => {
    const ok = await dispatchMealNotification(
      'Meal Mama Meal Prep — Reminder',
      `Time to prep! You have ${slots.length} meals scheduled this week for ${profile.familySize} servings.`,
    );
    if (ok) {
      showToast('Push notification dispatched!');
    } else {
      showToast('Browser notifications blocked. Enable permissions in browser settings.');
    }
    return ok;
  }, [profile.familySize, showToast, slots.length]);

  // Scheduled notification watcher when reminders are enabled
  useEffect(() => {
    if (!profile.remindersEnabled) return;
    const checkReminders = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayIdx = (now.getDay() + 6) % 7;

      const matching = slots.filter((s) => s.dayIndex === todayIdx && s.reminderTime === hhmm);
      for (const slot of matching) {
        const recipe = [...customRecipes, ...SEED_RECIPES].find((r) => r.id === slot.recipeId);
        if (recipe) {
          void dispatchMealNotification(
            `Prep Reminder: ${recipe.title}`,
            `Scheduled ${slot.mealType} (${slot.servings} servings). Prep time: ${recipe.prepMinutes} min.`,
          );
        }
      }
    };

    const timer = setInterval(checkReminders, 60000);
    return () => clearInterval(timer);
  }, [customRecipes, profile.remindersEnabled, slots]);

  const loadOwnerDashboardData = useCallback(async () => {
    if (!isOwner) {
      return { users: [profile], events: [] };
    }
    try {
      const usersSnap = await getDocs(query(collection(db, 'users'), limit(100)));
      const eventsSnap = await getDocs(
        query(collection(db, 'analyticsEvents'), orderBy('createdAt', 'desc'), limit(150)),
      );
      return {
        users: usersSnap.docs.map((d) => d.data() as UserProfile),
        events: eventsSnap.docs.map((d) => d.data() as AnalyticsEventRecord),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users / analyticsEvents');
    }
  }, [isOwner, profile]);

  const adminUpdateUserTier = useCallback(
    async (targetUid: string, tier: SubscriptionTier) => {
      if (!isOwner) return;
      try {
        await updateDoc(doc(db, 'users', targetUid), {
          subscriptionTier: tier,
          updatedAt: serverTimestamp(),
        });
        showToast(`Updated account tier to ${tier}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
      }
    },
    [isOwner, showToast],
  );

  const allRecipes = useMemo(() => [...customRecipes, ...SEED_RECIPES], [customRecipes]);
  const allDeals = useMemo(() => [...customDeals, ...SEED_DEALS], [customDeals]);

  const value: AppContextValue = {
    authReady,
    firebaseUser,
    profile,
    isOwner,
    theme,
    toggleTheme,
    signInWithGoogle,
    logout,
    recipes: allRecipes,
    customRecipeCount: customRecipes.length,
    weekId,
    setWeekId,
    slots,
    checkedKeys,
    customGroceryItems,
    deals: allDeals,
    selectedStoreId,
    setSelectedStoreId,
    toastMessage,
    showToast,
    toggleFavorite,
    addCustomRecipe,
    deleteCustomRecipe,
    addMealSlot,
    moveMealSlot,
    updateSlotServings,
    updateSlotReminder,
    removeMealSlot,
    clearWeekSlots,
    toggleGroceryChecked,
    addCustomGroceryItem,
    removeCustomGroceryItem,
    clearCheckedGroceryItems,
    toggleClipDeal,
    addCustomDeal,
    updatePreferences,
    updateSubscription,
    logAnalyticsEvent,
    sendTestReminder,
    loadOwnerDashboardData,
    adminUpdateUserTier,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
