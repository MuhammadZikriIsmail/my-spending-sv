import { json, error } from '@sveltejs/kit';
import { setupDB } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request, platform }) => {
  const db   = platform?.env?.DB;
  const id   = parseInt(params.id);
  const body = await request.json();
  const { amount, category, subcategory, description, tags, expense_date } = body;

  if (Number.isNaN(id)) throw error(400, 'invalid id');
  await setupDB(db);

  if (expense_date) {
    await db.prepare(
      `UPDATE expenses SET amount=?, category=?, subcategory=?, description=?, tags=?, expense_date=? WHERE id=?`
    ).bind(amount, category, subcategory ?? '', description ?? '', tags ?? '', expense_date, id).run();
  } else {
    await db.prepare(
      `UPDATE expenses SET amount=?, category=?, subcategory=?, description=?, tags=? WHERE id=?`
    ).bind(amount, category, subcategory ?? '', description ?? '', tags ?? '', id).run();
  }

  return json({ success: true });
};

export const DELETE: RequestHandler = async ({ params, platform }) => {
  const db = platform?.env?.DB;
  const id = parseInt(params.id);

  if (Number.isNaN(id)) throw error(400, 'invalid id');
  await setupDB(db);
  await db.prepare('DELETE FROM expenses WHERE id = ?').bind(id).run();

  return json({ success: true });
};
