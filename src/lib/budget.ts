export interface BudgetSubItem {
  name: string;
  budget: number;
}

export interface BudgetCategory {
  name: string;
  total: number;
  items: BudgetSubItem[];
}

export interface ParsedBudget {
  total: number;
  categories: BudgetCategory[];
}

export const MONTHLY_BUDGET_PREFIX = 'budget:';

export function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function budgetRuleNameForMonth(year: number, month: number): string {
  return `${MONTHLY_BUDGET_PREFIX}${toMonthKey(year, month)}`;
}

export function isMonthlyBudgetRule(ruleName: string | null | undefined): boolean {
  return typeof ruleName === 'string' && /^budget:\d{4}-\d{2}$/.test(ruleName);
}

export function extractMonthKeyFromRule(ruleName: string): string | null {
  if (!isMonthlyBudgetRule(ruleName)) return null;
  return ruleName.slice(MONTHLY_BUDGET_PREFIX.length);
}

export function parseBudgetRule(raw: string | null | undefined): ParsedBudget | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const b = parsed?.budget ?? parsed;
    if (!b || typeof b !== 'object') return null;

    if (Array.isArray(b)) {
      const categories: BudgetCategory[] = b.map((cat: any) => {
        const items: BudgetSubItem[] = Array.isArray(cat?.items)
          ? cat.items.map((it: any) => ({
              name: String(it?.name || 'Item'),
              budget: Number(it?.budget) || 0,
            }))
          : [];
        const itemsSum = items.reduce((s, i) => s + i.budget, 0);
        return {
          name: String(cat?.name || 'General'),
          total: Number(cat?.total) || itemsSum,
          items,
        };
      });
      const total = categories.reduce((s, c) => s + c.total, 0);
      return { total, categories };
    }

    const categories: BudgetCategory[] = [];
    let sumCategories = 0;
    for (const [key, val] of Object.entries(b)) {
      if (key === 'total') continue;
      const catObj = val as any;
      const items: BudgetSubItem[] =
        catObj && typeof catObj === 'object' && catObj.items && typeof catObj.items === 'object'
          ? Object.entries(catObj.items).map(([name, amount]) => ({
              name,
              budget: Number(amount) || 0,
            }))
          : [];
      const itemsSum = items.reduce((s, i) => s + i.budget, 0);
      const catTotal =
        typeof catObj === 'number'
          ? catObj
          : Number(catObj?.total) || itemsSum;
      categories.push({
        name: key,
        total: catTotal,
        items: items.length ? items : [{ name: 'Monthly limit', budget: catTotal }],
      });
      sumCategories += catTotal;
    }

    const total = Number((b as any).total) || sumCategories;
    return { total, categories };
  } catch {
    return null;
  }
}

export function serializeBudgetCategories(categories: BudgetCategory[]) {
  const grandTotal = categories.reduce((s, c) => s + (Number(c.total) || 0), 0);
  const budget: Record<string, any> = { total: grandTotal };

  for (const cat of categories) {
    const catName = cat.name.trim() || 'General';
    const items: Record<string, number> = {};
    cat.items.forEach((item, idx) => {
      const amount = Number(item.budget) || 0;
      const itemName = item.name.trim() || (amount > 0 ? `Item ${idx + 1}` : '');
      if (itemName) {
        items[itemName] = amount;
      }
    });
    budget[catName] = { total: Number(cat.total) || 0, items };
  }

  return { budget };
}
