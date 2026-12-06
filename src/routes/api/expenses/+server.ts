import { json, error } from '@sveltejs/kit';
import { setupDB, userByPhone } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, platform }) => {
  const db       = platform?.env?.DB;
  const phone    = url.searchParams.get('phone');
  const month    = url.searchParams.get('month');
  const year     = url.searchParams.get('year');
  const category = url.searchParams.get('category');

  if (!phone) throw error(400, 'phone required');
  await setupDB(db);

  const user = await userByPhone(db, phone);
  if (!user) return json([]);

  let sql = 'SELECT * FROM expenses WHERE user_id = ?';
  const args: any[] = [user.id];

  if (month)    { sql += ` AND strftime('%m', expense_date) = ?`; args.push(month.padStart(2, '0')); }
  if (year)     { sql += ` AND strftime('%Y', expense_date) = ?`; args.push(year); }
  if (category) { sql += ' AND category = ?';                    args.push(category); }
  sql += ' ORDER BY expense_date DESC';

  const res = await db.prepare(sql).bind(...args).all();
  return json(res.results);
};
