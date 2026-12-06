import { json, error } from '@sveltejs/kit';
import { setupDB, userByPhone } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, platform }) => {
  const db    = platform?.env?.DB;
  const phone = url.searchParams.get('phone');
  const now   = new Date();
  const year  = url.searchParams.get('year')  ?? now.getFullYear().toString();
  const month = url.searchParams.get('month') ?? String(now.getMonth() + 1);

  if (!phone) throw error(400, 'phone required');
  await setupDB(db);

  const user = await userByPhone(db, phone);
  if (!user) return json({ totalThisMonth: 0, countThisMonth: 0, byCategory: [], trend: [] });

  const mm = month.padStart(2, '0');

  const summary = await db.prepare(`
    SELECT COUNT(*) as count, COALESCE(SUM(amount),0) as total
    FROM expenses
    WHERE user_id = ?
      AND strftime('%m', expense_date) = ?
      AND strftime('%Y', expense_date) = ?
  `).bind(user.id, mm, year).first();

  const byCategory = await db.prepare(`
    SELECT category, SUM(amount) as total
    FROM expenses
    WHERE user_id = ?
      AND strftime('%m', expense_date) = ?
      AND strftime('%Y', expense_date) = ?
    GROUP BY category ORDER BY total DESC
  `).bind(user.id, mm, year).all();

  // Trend: 6 months ending at selected month
  const trendBase  = `${year}-${mm}-01`;
  const trendStart = await db.prepare(
    `SELECT date(?, '-5 months') as d`
  ).bind(trendBase).first<{ d: string }>();

  const trend = await db.prepare(`
    SELECT strftime('%Y-%m', expense_date) as month, SUM(amount) as total
    FROM expenses
    WHERE user_id = ?
      AND strftime('%Y-%m', expense_date) >= strftime('%Y-%m', ?)
      AND strftime('%Y-%m', expense_date) <= ?
    GROUP BY month ORDER BY month ASC
  `).bind(user.id, trendStart?.d ?? trendBase, `${year}-${mm}`).all();

  return json({
    totalThisMonth: summary?.total  ?? 0,
    countThisMonth: summary?.count  ?? 0,
    byCategory:     byCategory.results,
    trend:          trend.results,
  });
};