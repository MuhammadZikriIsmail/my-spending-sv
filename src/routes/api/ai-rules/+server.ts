import { json, error } from '@sveltejs/kit';
import { setupDB, userByPhone, ensureUser } from '$lib/server/db';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, platform }) => {
  const db        = platform?.env?.DB;
  const phone     = url.searchParams.get('phone');
  const rule_name = url.searchParams.get('rule_name');

  if (!phone) throw error(400, 'phone required');
  await setupDB(db);

  const user = await userByPhone(db, phone);
  if (!user) return json([]);

  let sql = `SELECT * FROM ai_rules WHERE user_id = ? AND rule_name != 'personality'`;
  const args: any[] = [user.id];

  if (rule_name) {
    sql += ' AND rule_name = ?';
    args.push(rule_name);
  }
  sql += ' ORDER BY created_at DESC';

  const res = await db.prepare(sql).bind(...args).all();
  return json(res.results ?? []);
};

export const POST: RequestHandler = async ({ request, platform }) => {
  const db   = platform?.env?.DB;
  const body = await request.json();
  const { phone, rule_name, value } = body;

  if (!phone || !rule_name || !value) {
    throw error(400, 'phone, rule_name and value required');
  }
  await setupDB(db);

  const user = await ensureUser(db, phone);
  const res  = await db.prepare(
    `INSERT INTO ai_rules (user_id, rule_name, value) VALUES (?, ?, ?)`
  ).bind(user.id, rule_name, value).run();

  return json({ success: true, id: res.meta.last_row_id }, { status: 201 });
};
