import { json, error } from '@sveltejs/kit';
import { setupDB } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request, platform }) => {
  const db   = platform?.env?.DB;
  const id   = parseInt(params.id);
  const body = await request.json();
  const { amount, category, subcategory, description, tags } = body;

  await setupDB(db);
  await db.prepare(
    `UPDATE expenses SET amount=?, category=?, subcategory=?, description=?, tags=? WHERE id=?`
  ).bind(amount, category, subcategory ?? '', description ?? '', tags ?? '', id).run();

  return json({ success: true });
};

export const DELETE: RequestHandler = async ({ params, platform }) => {
  const db = platform?.env?.DB;
  const id = parseInt(params.id);

  await setupDB(db);
  await db.prepare('DELETE FROM expenses WHERE id = ?').bind(id).run();

  return json({ success: true });
};
