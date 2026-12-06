export const CATEGORY_ICONS: Record<string, string> = {
  food: '🍜',
  dining: '🍽️',
  groceries: '🛒',
  transport: '🚗',
  fuel: '⛽',
  shopping: '🛍️',
  bills: '🧾',
  utilities: '⚡',
  housing: '🏠',
  rent: '🏠',
  entertainment: '🎮',
  health: '💊',
  medical: '🩺',
  education: '📚',
  travel: '✈️',
  subscriptions: '🔁',
  personal: '✨',
  savings: '🏦',
  investments: '📈',
  gifts: '🎁',
  general: '📦',
  other: '📦',
};

const PALETTE = [
  '#10b981', // emerald
  '#38bdf8', // sky
  '#f59e0b', // amber
  '#fb7185', // rose
  '#2dd4bf', // teal
  '#60a5fa', // blue
  '#f97316', // orange
  '#a3e635', // lime
];

export function getCategoryIcon(category: string | null | undefined): string {
  if (!category) return '📦';
  const key = category.trim().toLowerCase();
  if (CATEGORY_ICONS[key]) return CATEGORY_ICONS[key];
  for (const [k, icon] of Object.entries(CATEGORY_ICONS)) {
    if (key.includes(k)) return icon;
  }
  return '📦';
}

export function getCategoryColor(category: string | null | undefined, index?: number): string {
  if (typeof index === 'number') {
    return PALETTE[index % PALETTE.length];
  }
  const str = (category || 'General').trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export function formatRM(value: number | string | null | undefined): string {
  const num = Number(value) || 0;
  return `RM ${num.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRMCompact(value: number | string | null | undefined): string {
  const num = Number(value) || 0;
  if (num >= 1000) {
    return `RM ${(num / 1000).toFixed(num % 1000 === 0 ? 0 : 1)}k`;
  }
  return `RM ${num.toFixed(0)}`;
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

export const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
