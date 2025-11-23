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
    try {
      const res = await fetch('/api/links');
      if (!res.ok) throw new Error('Fetch failed');
      const data = await res.json();
      setLinks(data);
    } catch (err) {
      console.error(err);
      setLinks([]);
    }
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
      else {
        const created = await resp.json();
        setTarget(''); setCode('');
        setLinks(prev=>[created, ...prev]);
        try { await navigator.clipboard.writeText((process.env.NEXT_PUBLIC_BASE_URL || window.location.origin) + '/' + created.code); } catch {}
        alert('Short link created and copied to clipboard');
      }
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
            <button type="submit" disabled={loading} className="px-4 py-2 bg-blue-600 text-white rounded">{loading? 'Creating...': 'Create'}</button>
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
                <td className="max-w-xl truncate" style={{ maxWidth: '36rem' }} title={link.target_url}>
                  {link.target_url}
                </td>
                <td>{link.clicks}</td>
                <td>{link.last_clicked ? new Date(link.last_clicked).toLocaleString() : '-'}</td>
                <td>
                  <button
                    onClick={() => {
                      try { navigator.clipboard?.writeText((process.env.NEXT_PUBLIC_BASE_URL || window.location.origin) + '/' + link.code); } catch {}
                      alert('copied');
                    }}
                    className="mr-2 text-sm"
                  >
                    Copy
                  </button>
                  <a className="mr-2 text-sm text-blue-600" href={'/code/' + link.code}>Stats</a>
                  <button onClick={() => handleDelete(link.code)} className="text-sm text-red-600">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
