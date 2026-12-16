import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Clock,
  Heart,
  Minus,
  Plus,
  Search,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { MAX_FREE_CUSTOM_RECIPES, useApp } from '../context/AppContext';
import { DAY_NAMES, DIETARY_OPTIONS } from '../data/seedData';
import type { DietaryRestriction, GroceryCategory, Ingredient, MealType, Recipe } from '../types';
import { formatScaledAmount, getDietaryConflicts, getRecipeCostBreakdown, GROCERY_CATEGORY_ORDER } from '../utils/scaling';

interface RecipeLibraryProps {
  inspectedRecipe: { recipe: Recipe; servings?: number } | null;
  onInspectRecipe: (item: { recipe: Recipe; servings?: number } | null) => void;
  showNewRecipeModal: boolean;
  onCloseNewRecipeModal: () => void;
  onOpenNewRecipeModal: () => void;
}

const RecipeCardMedia: React.FC<{ recipe: Recipe }> = ({ recipe }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (recipe.imageUrl && !imgFailed) {
    return (
      <div className="aspect-[4/3] w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
        <img
          src={recipe.imageUrl}
          alt={recipe.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className="aspect-[4/3] w-full p-5 flex flex-col justify-between bg-gradient-to-br from-stone-100 to-stone-200 dark:from-stone-800 dark:to-stone-900 border-b border-stone-200 dark:border-stone-800"
      style={
        recipe.accentColor
          ? {
              backgroundImage: `linear-gradient(135deg, ${recipe.accentColor}22, ${recipe.accentColor}08)`,
            }
          : undefined
      }
    >
      <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
        <span className="capitalize font-medium">{recipe.mealType}</span>
        <Utensils className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
      </div>
      <div>
        <p className="font-mono text-xs text-stone-500 dark:text-stone-400">
          {recipe.ingredients.length} ingredients · {recipe.prepMinutes + recipe.cookMinutes}m total
        </p>
        <p className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100 mt-1 line-clamp-2">
          {recipe.title}
        </p>
      </div>
    </div>
  );
};

export const RecipeLibrary: React.FC<RecipeLibraryProps> = ({
  inspectedRecipe,
  onInspectRecipe,
  showNewRecipeModal,
  onCloseNewRecipeModal,
  onOpenNewRecipeModal,
}) => {
  const {
    recipes,
    customRecipeCount,
    profile,
    toggleFavorite,
    addMealSlot,
    addCustomRecipe,
    deleteCustomRecipe,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [mealFilter, setMealFilter] = useState<'all' | MealType>('all');
  const [ebtOnly, setEbtOnly] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [dietFilter, setDietFilter] = useState<DietaryRestriction | 'all'>('all');

  // Detail modal serving scaler state
  const [detailServings, setDetailServings] = useState<number>(profile.familySize);
  const [assignDay, setAssignDay] = useState<number>(0);
  const [assignSlotType, setAssignSlotType] = useState<MealType>('dinner');

  // New custom recipe form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mealType, setMealType] = useState<MealType>('dinner');
  const [prepMinutes, setPrepMinutes] = useState(15);
  const [cookMinutes, setCookMinutes] = useState(20);
  const [baseServings, setBaseServings] = useState(4);
  const [caloriesPerServing, setCaloriesPerServing] = useState(420);
  const [proteinGrams, setProteinGrams] = useState(28);
  const [dietaryTags, setDietaryTags] = useState<DietaryRestriction[]>(['High-Protein']);
  const [stepsText, setStepsText] = useState('Prep ingredients.\nCook evenly.\nPortion into containers.');
  const [ingredients, setIngredients] = useState<Ingredient[]>([
    {
      id: 'ing_1',
      name: 'Chicken Thighs',
      amount: 1.5,
      unit: 'lbs',
      category: 'Meat & Seafood',
      estimatedCost: 4.99,
      ebtEligible: true,
    },
    {
      id: 'ing_2',
      name: 'Brown Rice',
      amount: 2,
      unit: 'cups',
      category: 'Pantry & Grains',
      estimatedCost: 1.45,
      ebtEligible: true,
    },
  ]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (mealFilter !== 'all' && r.mealType !== mealFilter) return false;
      if (favoritesOnly && !profile.favoriteRecipeIds.includes(r.id)) return false;
      if (dietFilter !== 'all' && !r.dietaryTags.includes(dietFilter)) return false;
      if (ebtOnly) {
        const bd = getRecipeCostBreakdown(r);
        if (!bd.isFullyEbt) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.ingredients.some((i) => i.name.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [dietFilter, ebtOnly, favoritesOnly, mealFilter, profile.favoriteRecipeIds, recipes, search]);

  const openRecipeDetail = (recipe: Recipe) => {
    setDetailServings(profile.familySize);
    setAssignSlotType(recipe.mealType);
    onInspectRecipe({ recipe, servings: profile.familySize });
  };

  const activeDetail = inspectedRecipe?.recipe || null;
  const activeServings = inspectedRecipe ? detailServings : profile.familySize;

  const handleAddIngredientRow = () => {
    setIngredients((prev) => [
      ...prev,
      {
        id: `ing_${Date.now()}`,
        name: '',
        amount: 1,
        unit: 'cups',
        category: 'Produce',
        estimatedCost: 1.5,
        ebtEligible: true,
      },
    ]);
  };

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanIngredients = ingredients.filter((i) => i.name.trim().length > 0);
    if (!title.trim() || cleanIngredients.length === 0) {
      showToast('Enter a recipe title and at least one ingredient.');
      return;
    }

    const res = await addCustomRecipe({
      title: title.trim(),
      description: description.trim() || 'Custom household meal-prep recipe.',
      mealType,
      prepMinutes,
      cookMinutes,
      baseServings,
      dietaryTags,
      ingredients: cleanIngredients,
      steps: stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      caloriesPerServing,
      proteinGrams,
      accentColor: '#15803d',
    });

    if (!res.ok) {
      showToast(res.reason || 'Unable to save recipe.');
      return;
    }

    setTitle('');
    setDescription('');
    onCloseNewRecipeModal();
  };

  return (
    <div className="space-y-6">
      {/* Toolbar & Filters */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -transtone-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes, ingredients, or meal styles..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dietFilter}
              onChange={(e) => setDietFilter(e.target.value as DietaryRestriction | 'all')}
              aria-label="Filter by dietary restriction"
              className="px-3 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100"
            >
              <option value="all">All Dietary Needs</option>
              {DIETARY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <button
              onClick={() => setEbtOnly((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                ebtOnly
                  ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
              }`}
            >
              100% EBT SNAP Only
            </button>

            <button
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                favoritesOnly
                  ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                  : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800'
              }`}
            >
              Favorites ({profile.favoriteRecipeIds.length})
            </button>

            <button
              onClick={onOpenNewRecipeModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Recipe
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-stone-800 rounded-lg">
            {(['all', 'breakfast', 'lunch', 'dinner', 'snack'] as const).map((type) => (
              <button
                key={type}
                onClick={() => setMealFilter(type)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  mealFilter === type
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                }`}
              >
                {type}
              </button>
            ))}
          </div>

          <p className="text-xs text-stone-500 dark:text-stone-400 font-mono">
            {profile.subscriptionTier === 'free'
              ? `Custom recipes: ${customRecipeCount} / ${MAX_FREE_CUSTOM_RECIPES} (Free tier)`
              : `Custom recipes: ${customRecipeCount} / Unlimited (Premium)`}
          </p>
        </div>
      </div>

      {/* Recipe Grid */}
      {filteredRecipes.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-stone-800 dark:text-stone-200">
            No recipes match your current filters.
          </p>
          <button
            onClick={() => {
              setSearch('');
              setMealFilter('all');
              setEbtOnly(false);
              setFavoritesOnly(false);
              setDietFilter('all');
            }}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredRecipes.map((recipe) => {
            const isFav = profile.favoriteRecipeIds.includes(recipe.id);
            const bd = getRecipeCostBreakdown(recipe, profile.familySize);
            const conflicts = getDietaryConflicts(recipe, profile.dietaryRestrictions);
            const isCustom = !recipe.isPublic;

            return (
              <article
                key={recipe.id}
                className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <RecipeCardMedia recipe={recipe} />
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => openRecipeDetail(recipe)}
                        className="text-left font-display font-semibold text-base text-stone-900 dark:text-stone-100 hover:text-emerald-700 dark:hover:text-emerald-400 leading-snug"
                      >
                        {recipe.title}
                      </button>
                      <button
                        onClick={() => void toggleFavorite(recipe.id)}
                        aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
                        className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                          isFav
                            ? 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50'
                            : 'text-stone-400 hover:text-rose-600 dark:hover:text-rose-400'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    {/* Clean unboxed inline metadata per Zero-Pill rule */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="capitalize">{recipe.mealType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{recipe.prepMinutes + recipe.cookMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">${bd.costPerServing.toFixed(2)}/srv</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-medium ${
                          bd.isFullyEbt
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {bd.ebtSharePercent}% EBT SNAP
                      </span>
                    </div>

                    <p className="text-sm text-stone-600 dark:text-stone-300 line-clamp-2 leading-relaxed">
                      {recipe.description}
                    </p>

                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {recipe.dietaryTags.join(' · ') || 'Standard'}
                    </p>

                    {conflicts.length > 0 && (
                      <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Excludes household restriction: {conflicts.join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-2 bg-stone-50/60 dark:bg-stone-900">
                  <button
                    onClick={() => openRecipeDetail(recipe)}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    Scale &amp; Inspect
                  </button>

                  <div className="flex items-center gap-2">
                    {isCustom && (
                      <button
                        onClick={() => void deleteCustomRecipe(recipe.id)}
                        aria-label={`Delete ${recipe.title}`}
                        className="p-1.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        await addMealSlot({
                          dayIndex: 0,
                          mealType: recipe.mealType,
                          recipeId: recipe.id,
                          servings: profile.familySize,
                        });
                        showToast(`Scheduled "${recipe.title}" for Monday (${profile.familySize} servings).`);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 text-xs font-medium hover:bg-stone-800 dark:hover:bg-white whitespace-nowrap"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Add to Week
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Recipe Detail & Dynamic Serving Scaler Modal */}
      {activeDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
                  {activeDetail.title}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5" />
                  Prep {activeDetail.prepMinutes}m · Cook {activeDetail.cookMinutes}m ·{' '}
                  <span className="font-mono">{activeDetail.caloriesPerServing} kcal</span> ·{' '}
                  <span className="font-mono">{activeDetail.proteinGrams}g protein</span>
                </p>
              </div>
              <button
                onClick={() => onInspectRecipe(null)}
                aria-label="Close recipe detail"
                className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Dynamic Serving Scaler Bar */}
              {(() => {
                const bd = getRecipeCostBreakdown(activeDetail, activeServings);
                return (
                  <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                        Dynamic Serving Scaler (base: {activeDetail.baseServings} srv)
                      </p>
                      <div className="mt-2 flex items-center gap-3">
                        <button
                          onClick={() => setDetailServings((s) => Math.max(1, s - 1))}
                          aria-label="Decrease scaled servings"
                          className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-mono text-lg font-semibold text-stone-900 dark:text-stone-100 min-w-[90px] text-center">
                          {activeServings} servings
                        </span>
                        <button
                          onClick={() => setDetailServings((s) => Math.min(24, s + 1))}
                          aria-label="Increase scaled servings"
                          className="p-2 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                          (×{bd.factor.toFixed(2)})
                        </span>
                      </div>
                    </div>

                    <div className="text-right font-mono space-y-0.5">
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        Est. Total: ${bd.totalCost.toFixed(2)}
                      </p>
                      <p className="text-xs text-emerald-700 dark:text-emerald-400">
                        EBT SNAP Eligible: ${bd.ebtCost.toFixed(2)}
                      </p>
                      {bd.nonEbtCost > 0 && (
                        <p className="text-xs text-amber-700 dark:text-amber-400">
                          Non-EBT Out-of-Pocket: ${bd.nonEbtCost.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Scaled Ingredients Table */}
              <div>
                <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100 mb-2">
                  Scaled Ingredients
                </h4>
                <div className="border border-stone-200 dark:border-stone-800 rounded-lg divide-y divide-stone-200 dark:divide-stone-800">
                  {activeDetail.ingredients.map((ing) => {
                    const factor = activeServings / Math.max(1, activeDetail.baseServings);
                    const scaledQty = formatScaledAmount(ing.amount * factor);
                    const scaledCost = ing.estimatedCost * factor;
                    return (
                      <div
                        key={ing.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-4 text-sm"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 mr-2">
                            {scaledQty} {ing.unit}
                          </span>
                          <span className="text-stone-800 dark:text-stone-200">{ing.name}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                          <span
                            className={
                              ing.ebtEligible
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {ing.ebtEligible ? 'EBT' : 'Non-EBT'}
                          </span>
                          <span className="text-stone-700 dark:text-stone-300 w-14 text-right">
                            ${scaledCost.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Preparation Steps */}
              <div>
                <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100 mb-2">
                  Prep Instructions
                </h4>
                <ol className="space-y-2 text-sm text-stone-700 dark:text-stone-300 list-decimal pl-5">
                  {activeDetail.steps.map((step, i) => (
                    <li key={i} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <select
                  value={assignDay}
                  onChange={(e) => setAssignDay(Number(e.target.value))}
                  aria-label="Target day"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800"
                >
                  {DAY_NAMES.map((d, idx) => (
                    <option key={d} value={idx}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={assignSlotType}
                  onChange={(e) => setAssignSlotType(e.target.value as MealType)}
                  aria-label="Target meal slot"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 capitalize"
                >
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Prep Snack</option>
                </select>
              </div>

              <button
                onClick={async () => {
                  await addMealSlot({
                    dayIndex: assignDay,
                    mealType: assignSlotType,
                    recipeId: activeDetail.id,
                    servings: activeServings,
                  });
                  showToast(
                    `Added ${activeDetail.title} (${activeServings} servings) to ${DAY_NAMES[assignDay]}.`,
                  );
                  onInspectRecipe(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium"
              >
                <Check className="w-4 h-4" />
                Add Scaled Meal to Calendar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Custom Recipe Modal */}
      {showNewRecipeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <form
            onSubmit={(e) => void handleCreateRecipe(e)}
            className="w-full max-w-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden my-8"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-stone-800">
              <h3 className="font-display text-lg font-semibold text-stone-900 dark:text-stone-100">
                Add Custom Recipe
              </h3>
              <button
                type="button"
                onClick={onCloseNewRecipeModal}
                className="p-1.5 text-stone-500 hover:text-stone-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[72vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Recipe Title
                  </label>
                  <input
                    required
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Slow-Cooker Chicken Burrito Bowls"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Meal Category
                  </label>
                  <select
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealType)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snack">Snack</option>
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                      Servings
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={baseServings}
                      onChange={(e) => setBaseServings(Number(e.target.value) || 1)}
                      className="w-full px-2.5 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                      Prep (m)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={prepMinutes}
                      onChange={(e) => setPrepMinutes(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                      Cook (m)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cookMinutes}
                      onChange={(e) => setCookMinutes(Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Short Description
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Freezer-friendly batch prep notes..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Calories / Serving
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={caloriesPerServing}
                    onChange={(e) => setCaloriesPerServing(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                    Protein (g) / Serving
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={proteinGrams}
                    onChange={(e) => setProteinGrams(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1.5">
                  Dietary Tags
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DIETARY_OPTIONS.map((tag) => {
                    const active = dietaryTags.includes(tag);
                    return (
                      <button
                        type="button"
                        key={tag}
                        onClick={() =>
                          setDietaryTags((prev) =>
                            active ? prev.filter((t) => t !== tag) : [...prev, tag],
                          )
                        }
                        className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium'
                            : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-stone-600 dark:text-stone-300">
                    Ingredients &amp; EBT SNAP Eligibility
                  </label>
                  <button
                    type="button"
                    onClick={handleAddIngredientRow}
                    className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    + Add Ingredient
                  </button>
                </div>

                <div className="space-y-2">
                  {ingredients.map((ing, idx) => (
                    <div key={ing.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="Ingredient"
                        value={ing.name}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row)),
                          )
                        }
                        className="col-span-4 px-2.5 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                      />
                      <input
                        type="number"
                        step="0.25"
                        min={0.1}
                        value={ing.amount}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, amount: Number(e.target.value) || 0 } : row,
                            ),
                          )
                        }
                        className="col-span-2 px-2 py-1.5 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                      />
                      <input
                        type="text"
                        placeholder="unit"
                        value={ing.unit}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, unit: e.target.value } : row)),
                          )
                        }
                        className="col-span-2 px-2 py-1.5 text-xs rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                      />
                      <select
                        value={ing.category}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, category: e.target.value as GroceryCategory } : row,
                            ),
                          )
                        }
                        className="col-span-2 px-1.5 py-1.5 text-[11px] rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                      >
                        {GROCERY_CATEGORY_ORDER.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        title="Estimated cost USD"
                        value={ing.estimatedCost}
                        onChange={(e) =>
                          setIngredients((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, estimatedCost: Number(e.target.value) || 0 }
                                : row,
                            ),
                          )
                        }
                        className="col-span-1 px-1.5 py-1.5 text-xs font-mono rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                      />
                      <label className="col-span-1 flex items-center justify-center gap-1 text-[10px]">
                        <input
                          type="checkbox"
                          checked={ing.ebtEligible}
                          onChange={(e) =>
                            setIngredients((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, ebtEligible: e.target.checked } : row,
                              ),
                            )
                          }
                          title="EBT SNAP Eligible"
                        />
                        EBT
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 dark:text-stone-300 mb-1">
                  Prep Steps (one per line)
                </label>
                <textarea
                  rows={3}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onCloseNewRecipeModal}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-stone-200 dark:border-stone-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
              >
                Save Recipe
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
