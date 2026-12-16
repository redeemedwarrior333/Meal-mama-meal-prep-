import { jsPDF } from 'jspdf';
import { DAY_NAMES } from '../data/seedData';
import type { CompiledGroceryItem, Recipe, ScheduledMealSlot } from '../types';
import { formatScaledAmount, GROCERY_CATEGORY_ORDER, type StoreComparisonSummary } from './scaling';

export function exportGroceryListToPDF(
  items: CompiledGroceryItem[],
  checkedKeys: string[],
  storeSummary: StoreComparisonSummary,
  familySize: number,
  weekLabel: string,
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  let y = 48;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text('Meal Mama Meal Prep — Weekly Grocery & EBT Plan', margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Week of ${weekLabel}  |  Household: ${familySize}  |  Store: ${storeSummary.storeName}  |  Items: ${items.length}`,
    margin,
    y,
  );
  y += 18;

  // Summary box
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 54, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(21, 128, 61);
  doc.text(
    `EBT SNAP Covered: $${storeSummary.ebtCoveredTotal.toFixed(2)}`,
    margin + 14,
    y + 20,
  );
  doc.setTextColor(180, 83, 9);
  doc.text(
    `Non-EBT Out-of-Pocket: $${storeSummary.nonEbtOutOfPocket.toFixed(2)}`,
    margin + 195,
    y + 20,
  );
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Est. Net Total: $${storeSummary.finalNetCost.toFixed(2)}`,
    margin + 380,
    y + 20,
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Store & Coupon Savings: -$${storeSummary.couponSavings.toFixed(2)}   |   EBT Double Up Match: -$${storeSummary.ebtDoubleUpSavings.toFixed(2)}   |   Total Saved vs Baseline: $${storeSummary.totalSavings.toFixed(2)}`,
    margin + 14,
    y + 39,
  );
  y += 74;

  // Categorized items
  for (const cat of GROCERY_CATEGORY_ORDER) {
    const catItems = items.filter((item) => item.category === cat);
    if (catItems.length === 0) continue;

    ensureSpace(40);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(cat.toUpperCase(), margin, y);
    y += 6;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;

    for (const item of catItems) {
      ensureSpace(22);
      const isChecked = checkedKeys.includes(item.key);
      doc.setDrawColor(148, 163, 184);
      doc.rect(margin, y - 9, 10, 10);
      if (isChecked) {
        doc.setFont('helvetica', 'bold');
        doc.text('x', margin + 2.5, y - 1);
      }

      doc.setFont('helvetica', isChecked ? 'italic' : 'normal');
      doc.setFontSize(10);
      doc.setTextColor(isChecked ? 148 : 30, isChecked ? 163 : 41, isChecked ? 184 : 59);

      const qtyText = `${formatScaledAmount(item.amount)} ${item.unit}`;
      const labelText = `${item.name} (${qtyText})`;
      doc.text(labelText, margin + 18, y);

      const tagText = item.ebtEligible ? 'EBT SNAP' : 'Non-EBT';
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(item.ebtEligible ? 21 : 180, item.ebtEligible ? 128 : 83, item.ebtEligible ? 61 : 9);
      doc.text(tagText, pageWidth - margin - 105, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`$${item.bestStoreCost.toFixed(2)}`, pageWidth - margin - 42, y);

      y += 18;
    }
    y += 8;
  }

  doc.save(`meal-mama-meal-prep-grocery-${weekLabel.replace(/[^a-zA-Z0-9-]/g, '_')}.pdf`);
}

function pad(num: number): string {
  return String(num).padStart(2, '0');
}

function formatICSDate(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`
  );
}

export function exportRemindersICS(
  slots: ScheduledMealSlot[],
  recipes: Recipe[],
  prepDay: string,
  prepTime: string,
  groceryCount: number,
): void {
  const recipeMap = new Map(recipes.map((r) => [r.id, r]));
  const now = new Date();
  const monday = new Date(now);
  const diffToMon = (now.getDay() + 6) % 7;
  monday.setDate(now.getDate() - diffToMon);
  monday.setHours(9, 0, 0, 0);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Meal Mama Meal Prep//Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  // Weekly batch prep event
  const [prepHour, prepMin] = prepTime.split(':').map((v) => parseInt(v, 10) || 0);
  const prepDayIdx = Math.max(0, DAY_NAMES.indexOf(prepDay));
  const batchDate = new Date(monday);
  batchDate.setDate(monday.getDate() + prepDayIdx);
  batchDate.setHours(prepHour, prepMin, 0, 0);
  const batchEnd = new Date(batchDate.getTime() + 90 * 60000);

  lines.push(
    'BEGIN:VEVENT',
    `UID:batch-prep-${Date.now()}@mealmamaprep`,
    `DTSTAMP:${formatICSDate(now)}`,
    `DTSTART:${formatICSDate(batchDate)}`,
    `DTEND:${formatICSDate(batchEnd)}`,
    `SUMMARY:Weekly Meal Prep Session (${slots.length} planned meals)`,
    `DESCRIPTION:Shop ${groceryCount} grocery items and batch-prep your weekly meals.`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Meal prep session starts in 30 minutes',
    'END:VALARM',
    'END:VEVENT',
  );

  // Per-meal reminder events
  slots.forEach((slot, idx) => {
    const recipe = recipeMap.get(slot.recipeId);
    if (!recipe) return;
    const slotDate = new Date(monday);
    slotDate.setDate(monday.getDate() + slot.dayIndex);
    const defaultHour =
      slot.mealType === 'breakfast' ? 7 : slot.mealType === 'lunch' ? 12 : slot.mealType === 'snack' ? 15 : 17;
    if (slot.reminderTime) {
      const [h, m] = slot.reminderTime.split(':').map((v) => parseInt(v, 10) || 0);
      slotDate.setHours(h, m, 0, 0);
    } else {
      slotDate.setHours(defaultHour, 30, 0, 0);
    }
    const endDate = new Date(slotDate.getTime() + 45 * 60000);

    lines.push(
      'BEGIN:VEVENT',
      `UID:meal-${slot.id}-${idx}@mealmamaprep`,
      `DTSTAMP:${formatICSDate(now)}`,
      `DTSTART:${formatICSDate(slotDate)}`,
      `DTEND:${formatICSDate(endDate)}`,
      `SUMMARY:${slot.mealType.toUpperCase()}: ${recipe.title} (${slot.servings} servings)`,
      `DESCRIPTION:Prep ${recipe.prepMinutes}m / Cook ${recipe.cookMinutes}m. ${slot.prepNote || ''}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT15M',
      'ACTION:DISPLAY',
      `DESCRIPTION:Time to prep ${recipe.title}`,
      'END:VALARM',
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'meal-mama-meal-prep-reminders.ics';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function shareOrCopyForReminderApp(
  items: CompiledGroceryItem[],
  checkedKeys: string[],
  storeName: string,
): Promise<'shared' | 'copied'> {
  const unchecked = items.filter((i) => !checkedKeys.includes(i.key));
  const lines = [
    `Meal Mama Meal Prep Grocery List (${storeName})`,
    ...unchecked.map(
      (i) => `- [ ] ${i.name} (${formatScaledAmount(i.amount)} ${i.unit})${i.ebtEligible ? ' [EBT]' : ''}`,
    ),
  ];
  const text = lines.join('\n');

  if (navigator.share) {
    try {
      await navigator.share({
        title: `Grocery Reminders — ${storeName}`,
        text,
      });
      return 'shared';
    } catch {
      // Fall through to clipboard
    }
  }

  await navigator.clipboard.writeText(text);
  return 'copied';
}

export async function dispatchMealNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'meal-prep-reminder',
        });
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor
  }

  new Notification(title, { body, icon: '/pwa-192x192.png' });
  return true;
}
