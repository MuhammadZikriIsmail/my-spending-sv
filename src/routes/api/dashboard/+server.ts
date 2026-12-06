import { json, error } from '@sveltejs/kit';
import { setupDB, userByPhone } from '$lib/server/db';
import {
  extractMonthKeyFromRule,
  parseBudgetRule,
  toMonthKey,
  type ParsedBudget,
} from '$lib/budget';
import type { RequestHandler } from './$types';

function buildSixMonthKeys(yearNum: number, monthNum: number): string[] {
  const keys: string[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    let m = monthNum - offset;
    let y = yearNum;
    while (m < 1) {
      m += 12;
      y -= 1;
    }
    keys.push(toMonthKey(y, m));
  }
  return keys;
}

export const GET: RequestHandler = async ({ url, platform }) => {
  const db    = platform?.env?.DB;
  const phone = url.searchParams.get('phone');
  const now   = new Date();
  const yearNum  = Number(url.searchParams.get('year'))  || now.getFullYear();
  const monthNum = Number(url.searchParams.get('month')) || (now.getMonth() + 1);
  const year  = String(yearNum);
  const mm    = String(monthNum).padStart(2, '0');
  const selectedKey = toMonthKey(yearNum, monthNum);

  if (!phone) throw error(400, 'phone required');
  await setupDB(db);

  const monthKeys = buildSixMonthKeys(yearNum, monthNum);

  const user = await userByPhone(db, phone);
  if (!user) {
    return json({
      totalThisMonth: 0,
      countThisMonth: 0,
      prevMonthTotal: 0,
      byCategory: [],
      trend: monthKeys.map((m) => ({ month: m, total: 0, budget: null })),
      recentExpenses: [],
      budget: null,
      budgetSource: 'none',
    });
  }

  const prevMonthNum = monthNum === 1 ? 12 : monthNum - 1;
  const prevYearNum  = monthNum === 1 ? yearNum - 1 : yearNum;
  const prevYear = String(prevYearNum);
  const prevMm   = String(prevMonthNum).padStart(2, '0');

  const [summary, prevSummary, byCategory, trendRaw, recentExpenses, budgetRows] = await Promise.all([
    db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE user_id = ?
        AND strftime('%m', expense_date) = ?
        AND strftime('%Y', expense_date) = ?
    `).bind(user.id, mm, year).first(),

    db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE user_id = ?
        AND strftime('%m', expense_date) = ?
        AND strftime('%Y', expense_date) = ?
    `).bind(user.id, prevMm, prevYear).first(),

    db.prepare(`
      SELECT category, COUNT(*) as count, COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE user_id = ?
        AND strftime('%m', expense_date) = ?
        AND strftime('%Y', expense_date) = ?
      GROUP BY category
      ORDER BY total DESC
    `).bind(user.id, mm, year).all(),

    db.prepare(`
      SELECT strftime('%Y-%m', expense_date) as month, COALESCE(SUM(amount), 0) as total
      FROM expenses
      WHERE user_id = ?
        AND strftime('%Y-%m', expense_date) >= ?
        AND strftime('%Y-%m', expense_date) <= ?
      GROUP BY month
      ORDER BY month ASC
    `).bind(user.id, monthKeys[0], monthKeys[monthKeys.length - 1]).all(),

    db.prepare(`
      SELECT id, amount, category, subcategory, description, tags, expense_date, created_at
      FROM expenses
      WHERE user_id = ?
        AND strftime('%m', expense_date) = ?
        AND strftime('%Y', expense_date) = ?
      ORDER BY expense_date DESC, id DESC
      LIMIT 5
    `).bind(user.id, mm, year).all(),

    db.prepare(`
      SELECT id, rule_name, value
      FROM ai_rules
      WHERE user_id = ? AND (rule_name = 'budget' OR rule_name LIKE 'budget:%')
      ORDER BY updated_at DESC, id DESC
    `).bind(user.id).all(),
  ]);

  let legacyBudget: ParsedBudget | null = null;
  const monthlyBudgets = new Map<string, ParsedBudget>();

  for (const row of (budgetRows.results ?? []) as any[]) {
    const rName = String(row.rule_name || '');
    if (rName === 'budget') {
      if (!legacyBudget) legacyBudget = parseBudgetRule(row.value);
      continue;
    }
    const mk = extractMonthKeyFromRule(rName);
    if (mk && !monthlyBudgets.has(mk)) {
      const parsed = parseBudgetRule(row.value);
      if (parsed) monthlyBudgets.set(mk, parsed);
    }
  }

  const hasAnyMonthly = monthlyBudgets.size > 0;

  function resolveBudget(monthKey: string): {
    budget: ParsedBudget | null;
    source: 'monthly' | 'default' | 'none';
  } {
    const exact = monthlyBudgets.get(monthKey);
    if (exact) return { budget: exact, source: 'monthly' };
    if (!hasAnyMonthly && legacyBudget) return { budget: legacyBudget, source: 'default' };
    return { budget: null, source: 'none' };
  }

  const selectedBudget = resolveBudget(selectedKey);

  const trendMap = new Map<string, number>();
  for (const row of (trendRaw.results ?? []) as any[]) {
    trendMap.set(String(row.month), Number(row.total) || 0);
  }
  const trend = monthKeys.map((month) => ({
    month,
    total: trendMap.get(month) ?? 0,
    budget: resolveBudget(month).budget?.total ?? null,
  }));

  return json({
    totalThisMonth: Number(summary?.total) || 0,
    countThisMonth: Number(summary?.count) || 0,
    prevMonthTotal: Number(prevSummary?.total) || 0,
    byCategory:     byCategory.results ?? [],
    trend,
    recentExpenses: recentExpenses.results ?? [],
    budget:         selectedBudget.budget,
    budgetSource:   selectedBudget.source,
  });
};