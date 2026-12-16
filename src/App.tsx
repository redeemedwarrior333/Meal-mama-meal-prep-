import React, { useState } from 'react';
import { CalendarPlanner } from './components/CalendarPlanner';
import { DealsAndCoupons } from './components/DealsAndCoupons';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GroceryChecklist } from './components/GroceryChecklist';
import { NavigationShell } from './components/NavigationShell';
import { OwnersDashboard } from './components/OwnersDashboard';
import { ProfileAndReminders } from './components/ProfileAndReminders';
import { RecipeLibrary } from './components/RecipeLibrary';
import { AppProvider } from './context/AppContext';
import type { AppView, Recipe } from './types';

function WorkspaceContent() {
  const [activeView, setActiveView] = useState<AppView>('calendar');
  const [inspectedRecipe, setInspectedRecipe] = useState<{
    recipe: Recipe;
    servings?: number;
  } | null>(null);
  const [showNewRecipeModal, setShowNewRecipeModal] = useState(false);

  const openNewRecipe = () => {
    setActiveView('recipes');
    setShowNewRecipeModal(true);
  };

  const inspectRecipeFromCalendar = (recipe: Recipe, servings?: number) => {
    setActiveView('recipes');
    setInspectedRecipe({ recipe, servings });
  };

  return (
    <NavigationShell
      activeView={activeView}
      onNavigate={setActiveView}
      onOpenNewRecipe={openNewRecipe}
    >
      {activeView === 'calendar' && (
        <CalendarPlanner
          onGoToGrocery={() => setActiveView('grocery')}
          onInspectRecipe={inspectRecipeFromCalendar}
        />
      )}

      {activeView === 'recipes' && (
        <RecipeLibrary
          inspectedRecipe={inspectedRecipe}
          onInspectRecipe={setInspectedRecipe}
          showNewRecipeModal={showNewRecipeModal}
          onCloseNewRecipeModal={() => setShowNewRecipeModal(false)}
          onOpenNewRecipeModal={() => setShowNewRecipeModal(true)}
        />
      )}

      {activeView === 'grocery' && (
        <GroceryChecklist onGoToDeals={() => setActiveView('deals')} />
      )}

      {activeView === 'deals' && <DealsAndCoupons />}

      {activeView === 'profile' && <ProfileAndReminders />}

      {activeView === 'owner' && <OwnersDashboard />}
    </NavigationShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
