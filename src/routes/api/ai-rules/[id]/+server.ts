import { json, error } from '@sveltejs/kit';
import { setupDB } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const PUT: RequestHandler = async ({ params, request, platform }) => {
  const db   = platform?.env?.DB;
  const id   = parseInt(params.id);
  const body = await request.json();
  const { value } = body;

  if (!value) throw error(400, 'value required');
  await setupDB(db);
  await db.prepare(
    `UPDATE ai_rules SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
  ).bind(value, id).run();

  return json({ success: true });
};
/*
export const DELETE: RequestHandler = async ({ params, platform }) => {
  const db = platform?.env?.DB;
  const id = parseInt(params.id);

  await setupDB(db);
  await db.prepare('DELETE FROM ai_rules WHERE id = ?').bind(id).run();

  return json({ success: true });
};
*/