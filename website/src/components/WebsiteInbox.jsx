import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ArrowClockwise, Bell, EnvelopeSimple } from '@phosphor-icons/react';
import { useCloudgateApp, useCloudgateWebPush } from '@cloudgatedevs/cloudgate-app/react';
import { Modal } from './Motion';
import { Button } from './ui';

function BrowserAlerts() {
  const { action, busy, message, update } = useCloudgateWebPush();
  return <section className="rounded-xl bg-soft p-4">
    <h3 className="flex items-center gap-2 font-bold"><Bell size={18}/>Browser alerts</h3>
    <p className="mt-2 text-muted" role="status">{message}</p>
    {action && <Button className="mt-3" variant="outline" disabled={busy} onClick={update}>
      {action === 'disable' ? 'Turn off alerts' : action === 'enable' ? 'Turn on alerts' : 'Try again'}
    </Button>}
  </section>;
}

const pageSize = 5;
function Messages({ api }) {
  const [page, setPage] = useState(0);
  const [inbox, setInbox] = useState(null);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    const disconnect = api.connect({ onChange: refresh });
    window.addEventListener('focus', refresh);
    return () => { disconnect(); window.removeEventListener('focus', refresh); };
  }, [api, refresh]);
  useEffect(() => {
    let active = true;
    setError('');
    api.list({ skip: page * pageSize, take: pageSize }).then(result => {
      if (!Array.isArray(result?.items)) throw new Error('Invalid inbox');
      if (active) setInbox(result);
    }).catch(() => { if (active) setError('Could not load messages. Try refreshing your inbox.'); });
    return () => { active = false; };
  }, [api, page, revision]);
  async function markRead(id) {
    setReading(true);
    try { await api.read(id); refresh(); }
    catch { setError('Could not mark this message as read. Please try again.'); }
    finally { setReading(false); }
  }
  function changePage(next) { setInbox(null); setPage(next); }

  return <section aria-label="Messages">
    <div className="flex items-center justify-between">
      <h3 className="font-bold">Messages</h3>
      <Button variant="ghost" size="icon" aria-label="Refresh inbox" onClick={refresh}><ArrowClockwise size={18}/></Button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!error && !inbox && <p role="status">Loading messages…</p>}
    {inbox?.items.length === 0 && <p className="text-muted">No messages yet.</p>}
    {inbox?.items.map(item => <article className="space-y-2 border-t border-line py-4" key={item.id}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        {!item.isRead && <span className="rounded-md bg-brand/10 px-2 py-1 font-bold text-brand">Unread</span>}
        {item.creationTime && <time dateTime={item.creationTime}>{new Date(item.creationTime).toLocaleString()}</time>}
      </div>
      <h4 className="font-bold">{item.title}</h4>
      <p className="whitespace-pre-wrap">{item.body}</p>
      {!item.isRead && <Button variant="outline" disabled={reading} onClick={() => markRead(item.id)}>Mark as read</Button>}
    </article>)}
    {(page > 0 || inbox?.totalCount > pageSize) && <div className="flex justify-between gap-2">
      <Button variant="ghost" disabled={!page} onClick={() => changePage(page - 1)}>Newer</Button>
      <Button variant="ghost" disabled={!inbox || (page + 1) * pageSize >= inbox.totalCount} onClick={() => changePage(page + 1)}>Older</Button>
    </div>}
  </section>;
}

function InboxAccount() {
  const app = useCloudgateApp();
  const { auth, notifications, webPush } = app.client;
  // Drop the previous account's messages immediately, even while the new profile is loading.
  const userId = useSyncExternalStore(auth.subscribe, () => auth.getUser()?.id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    try { await app.signOut(); }
    catch { setError('Could not sign out. Please try again.'); }
    finally { setBusy(false); }
  }
  if (app.loading) return <p role="status">Checking your account…</p>;
  if (busy) return <p role="status">Signing out…</p>;
  if (app.error) return <>
    <p role="alert">Could not check your account.</p>
    <Button onClick={app.refresh}>Try again</Button>
    <Button variant="ghost" onClick={signOut}>Sign out</Button>
  </>;
  if (!userId) return <>
    <p className="text-muted">Sign in to read your messages and choose whether to receive browser alerts.</p>
    <Button onClick={() => app.client.login(new URL('/?inbox=1', location.origin).href)}>Sign in</Button>
  </>;
  if (String(app.profile?.id) !== String(userId)) return <p role="status">Checking your account…</p>;

  return <div key={userId} className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span>{app.profile.name || app.profile.email}</span>
      <Button variant="outline" onClick={signOut}>Sign out</Button>
    </div>
    {error && <p role="alert">{error}</p>}
    {webPush && <BrowserAlerts/>}
    <Messages api={notifications}/>
  </div>;
}

export function WebsiteInbox() {
  const { client, loading } = useCloudgateApp();
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get('inbox') === '1');
  useEffect(() => {
    if (!loading) return client.auth.startSessionMonitor();
  }, [client, loading]);
  function close() {
    setOpen(false);
    const url = new URL(location.href);
    if (url.searchParams.get('inbox') === '1') {
      url.searchParams.delete('inbox');
      history.replaceState(history.state, '', url);
    }
  }
  return <>
    <button className="quiet-link min-h-11" aria-haspopup="dialog" onClick={() => setOpen(true)}><EnvelopeSimple size={18}/>Inbox</button>
    {createPortal(<Modal open={open} onClose={close} titleId="inbox-title" className="max-w-lg">
      {open && <div className="space-y-4 p-6 text-sm leading-relaxed [overflow-wrap:anywhere]">
        <h2 className="pr-10 text-2xl font-bold tracking-tight" id="inbox-title">Your inbox</h2>
        <InboxAccount/>
      </div>}
    </Modal>, document.body)}
  </>;
}
