import { json, error } from '@sveltejs/kit';
import { setupDB, userByPhone, ensureUser } from '$lib/server/db';
import {
  budgetRuleNameForMonth,
  extractMonthKeyFromRule,
  parseBudgetRule,
  toMonthKey,
} from '$lib/budget';
import type { RequestHandler } from './$types';

async function upsertRule(db: any, userId: number, ruleName: string, value: string) {
  const existing = await db
    .prepare('SELECT id FROM ai_rules WHERE user_id = ? AND rule_name = ? ORDER BY id DESC LIMIT 1')
    .bind(userId, ruleName)
    .first();

  if (existing?.id) {
    await db
      .prepare('UPDATE ai_rules SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .bind(value, existing.id)
      .run();
    return Number(existing.id);
  }

  const res = await db
    .prepare('INSERT INTO ai_rules (user_id, rule_name, value) VALUES (?, ?, ?)')
    .bind(userId, ruleName, value)
    .run();
  return Number(res.meta.last_row_id);
}

export const GET: RequestHandler = async ({ url, platform }) => {
  const db = platform?.env?.DB;
  const phone = url.searchParams.get('phone');
  const now = new Date();
  const year = Number(url.searchParams.get('year')) || now.getFullYear();
  const month = Number(url.searchParams.get('month')) || now.getMonth() + 1;

  if (!phone) throw error(400, 'phone required');
  await setupDB(db);

  const monthKey = toMonthKey(year, month);
  const mm = String(month).padStart(2, '0');
  const user = await userByPhone(db, phone);

  if (!user) {
    return json({
      monthKey,
      hasCustom: false,
      ruleId: null,
      value: null,
      defaultValue: null,
      configuredMonths: [],
      actualSpend: { total: 0, byCategory: {} },
    });
  }

  const [budgetRows, spendRows] = await Promise.all([
    db
      .prepare(
        `SELECT id, rule_name, value, updated_at
         FROM ai_rules
         WHERE user_id = ? AND (rule_name = 'budget' OR rule_name LIKE 'budget:%')
         ORDER BY updated_at DESC, id DESC`
      )
      .bind(user.id)
      .all(),

    db
      .prepare(
        `SELECT category, COALESCE(SUM(amount), 0) as total
         FROM expenses
         WHERE user_id = ?
           AND strftime('%m', expense_date) = ?
           AND strftime('%Y', expense_date) = ?
         GROUP BY category`
      )
      .bind(user.id, mm, String(year))
      .all(),
  ]);

  let defaultValue: string | null = null;
  let currentMonthRow: { id: number; value: string } | null = null;
  const monthlyMap = new Map<string, { id: number; month: string; total: number; value: string }>();

  for (const row of (budgetRows.results ?? []) as any[]) {
    const rName = String(row.rule_name || '');
    if (rName === 'budget') {
      if (defaultValue === null) defaultValue = String(row.value || '');
      continue;
    }

    const mk = extractMonthKeyFromRule(rName);
    if (!mk || monthlyMap.has(mk)) continue;

    const parsed = parseBudgetRule(row.value);
    monthlyMap.set(mk, {
      id: Number(row.id),
      month: mk,
      total: parsed?.total ?? 0,
      value: String(row.value || ''),
    });

    if (mk === monthKey) {
      currentMonthRow = { id: Number(row.id), value: String(row.value || '') };
    }
  }

  const configuredMonths = [...monthlyMap.values()].sort((a, b) =>
    b.month.localeCompare(a.month)
  );

  let actualTotal = 0;
  const byCategory: Record<string, number> = {};
  for (const r of (spendRows.results ?? []) as any[]) {
    const amt = Number(r.total) || 0;
    actualTotal += amt;
    if (r.category) {
      byCategory[String(r.category).trim().toLowerCase()] = amt;
    }
  }

  return json({
    monthKey,
    hasCustom: Boolean(currentMonthRow),
    ruleId: currentMonthRow?.id ?? null,
    value: currentMonthRow?.value ?? null,
    defaultValue,
    configuredMonths,
    actualSpend: {
      total: actualTotal,
      byCategory,
    },
  });
};

export const PUT: RequestHandler = async ({ request, platform }) => {
  const db = platform?.env?.DB;
  const body = await request.json();
  const { phone, year, month, value } = body;

  const yearNum = Number(year);
  const monthNum = Number(month);

  if (!phone || !yearNum || !monthNum || monthNum < 1 || monthNum > 12 || !value) {
    throw error(400, 'phone, year, month, and value are required');
  }

  await setupDB(db);
  const user = await ensureUser(db, phone);

  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  const ruleName = budgetRuleNameForMonth(yearNum, monthNum);
  const id = await upsertRule(db, user.id, ruleName, serialized);

  // Keep legacy 'budget' rule synced with the current calendar month for bot compatibility
  const now = new Date();
  if (yearNum === now.getFullYear() && monthNum === now.getMonth() + 1) {
    await upsertRule(db, user.id, 'budget', serialized);
  }

  return json({
    success: true,
    id,
    monthKey: toMonthKey(yearNum, monthNum),
  });
};

export const DELETE: RequestHandler = async ({ url, platform }) => {
  const db = platform?.env?.DB;
  const phone = url.searchParams.get('phone');
  const yearNum = Number(url.searchParams.get('year'));
  const monthNum = Number(url.searchParams.get('month'));

  if (!phone || !yearNum || !monthNum || monthNum < 1 || monthNum > 12) {
    throw error(400, 'phone, year, and month are required');
  }

  await setupDB(db);
  const user = await userByPhone(db, phone);
  if (!user) return json({ success: true });

  const ruleName = budgetRuleNameForMonth(yearNum, monthNum);
  await db
    .prepare('DELETE FROM ai_rules WHERE user_id = ? AND rule_name = ?')
    .bind(user.id, ruleName)
    .run();

  return json({ success: true });
};
