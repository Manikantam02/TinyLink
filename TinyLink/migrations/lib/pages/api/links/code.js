import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';

export default function StatsPage() {
  const router = useRouter();
  const { code } = router.query;
  const [data, setData] = useState(null);
  const [base, setBase] = useState('');

  useEffect(()=>{
    if (typeof window !== 'undefined') setBase(window.location.origin);
  }, []);

  useEffect(()=>{
    if (!code) return;
    fetch('/api/links/' + code).then(r=>{
      if (!r.ok) throw new Error('not found');
      return r.json();
    }).then(j=>setData(j)).catch(()=>setData({ error: 'not found' }));
  },[code]);

  if (!data) return <div className="p-6">Loading...</div>;
  if (data.error) return <div className="p-6">Not found</div>;

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-2xl mx-auto bg-white p-6 rounded shadow">
        <h1 className="text-xl font-semibold mb-3">Stats for {data.code}</h1>
        <div className="mb-2">Short URL: <a className="text-blue-600" href={'/' + data.code}>{(process.env.NEXT_PUBLIC_BASE_URL || base) + '/' + data.code}</a></div>
        <div>Target URL: <a className="text-blue-600" href={data.target_url} target="_blank" rel="noreferrer">{data.target_url}</a></div>
        <div className="mt-2">Clicks: {data.clicks}</div>
        <div>Created: {new Date(data.created_at).toLocaleString()}</div>
        <div>Last clicked: {data.last_clicked ? new Date(data.last_clicked).toLocaleString() : '-'}</div>
      </div>
    </div>
  );
}

