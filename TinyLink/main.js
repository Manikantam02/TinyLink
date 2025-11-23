// # TinyLink — Project Files

// Below are the files for a Next.js (Pages Router) TinyLink project that matches the assignment PDF. Copy each file into your project repository with the same path and contents.

// ---

// ## `package.json`

json
{
  "name": "tinylink"
  "version": "1.0.0"
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
        "start": "next start",
    "lint": "next lint"
  }
  "dependencies": {
    "next": "13.5.6",
    "react": "18.2.0",
    "react-dom": "18.2.0",
    "pg": "8.11.0",
    "clsx": "1.2.1"
  },
  "devDependencies": {
    "autoprefixer": "10.4.14",
    "postcss": "8.4.26",
    "tailwindcss": "3.4.8"
  }
}
```

---

## `migrations/create_links_table.sql`

```sql
CREATE TABLE IF NOT EXISTS links (
  code VARCHAR(8) PRIMARY KEY,
  target_url TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_clicked TIMESTAMP WITH TIME ZONE NULL
);
CREATE INDEX IF NOT EXISTS idx_links_target_url ON links (target_url);
```

---

## `.env.example`

```
DATABASE_URL=postgres://user:password@host:5432/dbname
NEXT_PUBLIC_BASE_URL=https://your-deployed-site.vercel.app
```

---

## `next.config.js`

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
}
module.exports = nextConfig
```

---

## `tailwind.config.js`

```js
module.exports = {
  content: ['./pages/**/*.{js,jsx}', './components/**/*.{js,jsx}'],
  theme: { extend: {} },
  plugins: [],
}
```

---

## `postcss.config.js`

```js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

---

## `styles/globals.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

html, body, #__next { height: 100%; }
body { @apply bg-slate-50 text-slate-800; }
```

---

## `lib/db.js`

```js
import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export default {
  query: (text, params) => pool.query(text, params),
  pool
};
```

---

## `pages/api/links/index.js`

```js
import db from '../../../lib/db';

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
```

---

## `pages/api/links/[code].js`

```js
import db from '../../../lib/db';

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
```

---

## `pages/healthz.js`

```js
export default function Health() {
  // Return simple JSON from the page server-side using getServerSideProps would be ideal
  return null;
}

export async function getServerSideProps({ res }) {
  res.setHeader('Content-Type', 'application/json');
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, version: '1.0' }));
  return { props: {} };
}
```

---

## `pages/[code].js` (redirect handler)

```js
import db from '../lib/db';

export async function getServerSideProps({ params, res }) {
  const code = params.code;
  const { rows } = await db.query('SELECT target_url FROM links WHERE code=$1', [code]);
  if (rows.length === 0) {
    res.statusCode = 404;
    return { notFound: true };
  }
  const target = rows[0].target_url;
  await db.query('UPDATE links SET clicks = clicks + 1, last_clicked = now() WHERE code=$1', [code]);

  res.writeHead(302, { Location: target });
  res.end();
  return { props: {} };
}

export default function RedirectPage() { return null; }
```

---

## `pages/index.js` (Dashboard - minimal, functional)

```js
import { useEffect, useState } from 'react';

function shortenInputIsValid(code) {
  return code === '' || /^[A-Za-z0-9]{6,8}$/.test(code);
}

export default function Dashboard() {
  const [links, setLinks] = useState([]);
  const [target, setTarget] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  useEffect(()=>{ fetchLinks(); }, []);

  async function fetchLinks() {
    const res = await fetch('/api/links');
    const data = await res.json();
    setLinks(data);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    if (!target) return setError('Enter a target URL');
    if (!shortenInputIsValid(code)) return setError('Custom code must be 6-8 alphanumeric');
    setLoading(true);
    try {
      const resp = await fetch('/api/links', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ code: code || undefined, target_url: target }) });
      if (resp.status === 409) { setError('Code already exists'); }
      else if (!resp.ok) { const j = await resp.json(); setError(j.error || 'Error'); }
      else { const created = await resp.json(); setTarget(''); setCode(''); setLinks(prev=>[created, ...prev]); navigator.clipboard?.writeText(window.location.origin + '/' + created.code); alert('Short link created and copied to clipboard'); }
    } catch (err) { setError('Network error'); }
    setLoading(false);
  }

  async function handleDelete(codeToDelete) {
    if (!confirm('Delete this link?')) return;
    const resp = await fetch('/api/links/' + codeToDelete, { method: 'DELETE' });
    if (resp.status === 204) setLinks(l=>l.filter(x=>x.code!==codeToDelete));
    else alert('Delete failed');
  }

  const filtered = links.filter(l => l.code.includes(filter) || l.target_url.includes(filter));

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto bg-white p-6 rounded shadow">
        <h1 className="text-2xl font-semibold mb-4">TinyLink — Dashboard</h1>
        <form onSubmit={handleCreate} className="space-y-3 mb-4">
          <div>
            <label className="block text-sm font-medium">Target URL</label>
            <input value={target} onChange={e=>setTarget(e.target.value)} placeholder="https://example.com/long/path" className="mt-1 block w-full p-2 border rounded" />
          </div>
          <div>
            <label className="block text-sm font-medium">Custom Code (optional)</label>
            <input value={code} onChange={e=>setCode(e.target.value)} placeholder="6-8 chars" className="mt-1 block w-48 p-2 border rounded" />
          </div>
          {error && <div className="text-red-600">{error}</div>}
          <div>
            <button disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded">{loading? 'Creating...': 'Create'}</button>
          </div>
        </form>

        <div className="mb-3">
          <input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search code or URL" className="p-2 border rounded w-full" />
        </div>

        <table className="w-full text-left table-auto">
          <thead>
            <tr className="border-b"><th className="py-2">Code</th><th>Target</th><th>Clicks</th><th>Last Clicked</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {filtered.length===0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">No links found</td></tr>}
            {filtered.map(link => (
              <tr key={link.code} className="border-b">
                <td className="py-2 font-mono">{link.code}</td>
                <td className="max-w-xl truncate" style={{maxWidth: '
```
