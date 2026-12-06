import { json } from '@sveltejs/kit';
import { setupDB } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ platform }) => {
  const db = platform?.env?.DB;
  await setupDB(db);

  const res = await db.prepare(`
    SELECT u.id, u.phone_number, u.created_at,
           COUNT(e.id) as expense_count,
           COALESCE(SUM(e.amount), 0) as total_spent
    FROM users u
    LEFT JOIN expenses e ON e.user_id = u.id
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `).all();

  return json(res.results);
};
