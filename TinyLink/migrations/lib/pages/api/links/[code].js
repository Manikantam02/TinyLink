import db from '../../../../lib/db';

export default async function handler(req, res) {
  const { code } = req.query;
  if (req.method === 'GET') {
    const { rows } = await db.query('SELECT code, target_url, clicks, last_clicked, created_at FROM links WHERE code=$1', [code]);
    if (rows.length === 0) return res.status(404).json({ error: 'not found' });
    return res.status(200).json(rows[0]);
  } else if (req.method === 'DELETE') {
    const { rowCount } = await db.query('DELETE FROM links WHERE code=$1', [code]);
    if (rowCount === 0) return res.status(404).json({ error: 'not found' });
    return res.status(204).end();
  } else {
    res.setHeader('Allow', ['GET', 'DELETE']);
    return res.status(405).end();
  }
}
