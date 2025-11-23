import db from '../../../../lib/db';

const CODE_REGEX = /^[A-Za-z0-9]{6,8}$/;

function validateUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method === 'POST') {
    const { code, target_url } = req.body || {};
    if (!target_url || !validateUrl(target_url)) {
      return res.status(400).json({ error: 'invalid target_url' });
    }
    if (code && !CODE_REGEX.test(code)) {
      return res.status(400).json({ error: 'invalid code; must match [A-Za-z0-9]{6,8}' });
    }

    let finalCode = code;
    if (!finalCode) {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      const len = 7;
      const rand = () => Array.from({length: len}).map(()=>alphabet[Math.floor(Math.random()*alphabet.length)]).join('');
      for (let i=0;i<10;i++) {
        const candidate = rand();
        const { rowCount } = await db.query('SELECT 1 FROM links WHERE code=$1', [candidate]);
        if (rowCount === 0) { finalCode = candidate; break; }
      }
      if (!finalCode) return res.status(500).json({ error: 'could not generate unique code' });
    } else {
      const { rowCount } = await db.query('SELECT 1 FROM links WHERE code=$1', [finalCode]);
      if (rowCount > 0) return res.status(409).json({ error: 'code already exists' });
    }

    const insert = await db.query(
      'INSERT INTO links(code, target_url) VALUES($1,$2) RETURNING code, target_url, clicks, created_at, last_clicked',
      [finalCode, target_url]
    );
    return res.status(201).json(insert.rows[0]);
  } else if (req.method === 'GET') {
    const { rows } = await db.query('SELECT code, target_url, clicks, last_clicked, created_at FROM links ORDER BY created_at DESC');
    return res.status(200).json(rows);
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).end();
  }
}
