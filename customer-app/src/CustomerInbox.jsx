import { useEffect, useState } from 'react';
import { Bell, ArrowClockwise } from '@phosphor-icons/react';
import { Button } from './components/ui';
import { useCloudgateWebPush } from '@cloudgatedevs/cloudgate-app/react';
import { cloudgate } from './services/cloudgate';

function BrowserAlerts() {
  const { action, busy, message, update } = useCloudgateWebPush();
  return <div className="inbox-alerts">
    <h3><Bell size={18}/> Browser alerts</h3>
    <p role="status">{message}</p>
    {action && <Button disabled={busy} variant={action === 'enable' ? undefined : action === 'retry' ? 'ghost' : 'outline'} onClick={update}>
      {action === 'disable' ? 'Turn off alerts' : action === 'enable' ? 'Turn on alerts' : 'Try again'}
    </Button>}
  </div>;
}

const pageSize = 5;
export function CustomerInbox() {
  const [page, setPage] = useState(0);
  const [inbox, setInbox] = useState(null);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(current => current + 1);
  const api = cloudgate.notifications;
  useEffect(() => {
    const disconnect = api.connect({ onChange: refresh });
    const receive = event => { if (event.data?.type === 'REFRESH_INBOX') refresh(); };
    window.addEventListener('focus', refresh);
    navigator.serviceWorker?.addEventListener('message', receive);
    return () => {
      disconnect();
      window.removeEventListener('focus', refresh);
      navigator.serviceWorker?.removeEventListener('message', receive);
    };
  }, [api]);
  useEffect(() => {
    let active = true;
    setError('');
    api.list({ skip: page * pageSize, take: pageSize }).then(result => {
      if (!Array.isArray(result?.items)) throw new Error('Invalid inbox');
      if (active) setInbox(result);
    }).catch(() => { if (active) setError('Could not load your inbox. Try refreshing it.'); });
    return () => { active = false; };
  }, [api, page, revision]);

  async function markRead(id) {
    setReading(true);
    try {
      await api.read(id);
      refresh();
    } catch { setError('Could not mark this message as read. Try again.'); }
    finally { setReading(false); }
  }
  function changePage(next) { setInbox(null); setPage(next); }

  return <section className="customer-inbox" aria-labelledby="inbox-title">
    <div className="flex items-center justify-between">
      <h2 id="inbox-title">Your inbox</h2>
      <Button variant="ghost" size="icon" aria-label="Refresh inbox" onClick={refresh}><ArrowClockwise size={20}/></Button>
    </div>
    {error && <p className="account-error" role="alert">{error}</p>}
    {!error && !inbox && <p role="status">Loading your inbox…</p>}
    {inbox?.items.length === 0 && <p>No messages yet.</p>}
    {inbox?.items.map(item => <article key={item.id}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {!item.isRead && <span className="rounded-md bg-brand/10 px-2 py-1 font-bold text-brand">Unread</span>}
        {item.creationTime && <time dateTime={item.creationTime}>{new Date(item.creationTime).toLocaleString()}</time>}
      </div>
      <h3>{item.title}</h3>
      <p className="whitespace-pre-wrap">{item.body}</p>
      {!item.isRead && <Button variant="outline" disabled={reading} onClick={() => markRead(item.id)}>Mark as read</Button>}
    </article>)}
    {inbox?.totalCount > pageSize && <div className="flex justify-between gap-2">
      <Button disabled={!page} variant="ghost" onClick={() => changePage(page - 1)}>Newer</Button>
      <Button disabled={(page + 1) * pageSize >= inbox.totalCount} variant="ghost" onClick={() => changePage(page + 1)}>Older</Button>
    </div>}
    <BrowserAlerts />
  </section>;
}
