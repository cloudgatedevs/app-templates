import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, Route, useLocation } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, ClipboardList, Clock3, Layers3, Plus, Search, ShieldCheck, X } from 'lucide-react';
import { CloudgateBackoffice, RequireAuth, useAuthContext, useCloudgate, useSettings } from '@cloudgatedevs/cloudgate-client-react/react';
import { canAccessBackoffice } from '@cloudgatedevs/cloudgate-client-react/platform';
import { cloudgate } from './services/cloudgate';
import { canListRequests, canCreateRequest, createRequest, listRequests } from './services/requests';
import { features } from './features';
import metadata from '../template.json';

const navigation = [{ to: '/', label: 'Requests', icon: ClipboardList, group: 'Business', permission: 'backoffice.access' }];
const labels = { new: 'Received', active: 'In progress', complete: 'Completed' };
const statusClasses = { new: 'ba-status-new', active: 'ba-status-active', complete: 'ba-status-complete' };
const Status = ({ value }) => <span className={`ba-status ${statusClasses[value] || statusClasses.new}`}>{labels[value] || 'Received'}</span>;
function Brand() {
  const { settings } = useSettings();
  return <Link className="ba-brand" to="/">{settings.app_logo_url ? <img src={settings.app_logo_url} alt=""/> : <span className="ba-mark"><Layers3 size={22}/></span>}<span>{settings.app_name || 'Relay'}<small>Good work, together.</small></span></Link>;
}
function PublicShell({ children }) {
  const { client } = useCloudgate();
  const { currentUser, logout } = useAuthContext();
  const { pathname } = useLocation();
  const signed = !!currentUser?.user?.id;
  const admin = signed && canAccessBackoffice(currentUser.user);
  return <div className="business-app">
    <a className="ba-skip" href="#main">Skip to content</a>
    <header className="ba-header ba-container"><Brand/><nav aria-label="Main navigation">
      <NavLink to="/" end>Overview</NavLink>
      <NavLink to="/account" end>My requests</NavLink>
      {signed && features.notifications && client.webPush && <NavLink to="/account/notifications">Inbox</NavLink>}
      {signed ? <button onClick={() => logout(true)}>Sign out</button> : <button onClick={() => client.login(new URL('/account', location.origin).href)}>Sign in</button>}
    </nav></header>
    <main id="main" tabIndex={-1} key={pathname} className="ba-page">{children}</main>
    <footer className="ba-footer ba-container"><span>Thoughtful service. A clearer way forward.</span><div>{signed && <Link to="/account/profile">My profile</Link>}{admin && <Link to="/admin">Manage business</Link>}<Link to="/admin" aria-label="Cloudgate management sign-in"><img src="/favicon.png" alt=""/>Cloudgate</Link></div></footer>
  </div>;
}
function Home() {
  return <PublicShell><section className="ba-hero ba-container"><div className="ba-hero-copy"><p className="ba-eyebrow">Your next chapter starts here</p><h1>A little clarity.<br/>A lot of possibility.</h1><p className="ba-lead">Bring us your next idea. We’ll help you move it forward, with a clear plan and everything in one place.</p><div className="ba-actions"><Link className="ba-button" to="/account">Open your workspace</Link><a className="ba-button ba-secondary" href="#how-it-works">How it works</a></div><div className="ba-trust"><ShieldCheck size={18}/><span>Your requests. Your space. Your pace.</span></div></div><div className="ba-hero-art"><div className="ba-art-header"><span>Room to make progress</span><Layers3 size={25}/></div><div className="ba-project-card"><div className="ba-project-top"><span className="ba-avatar">NS</span><Status value="active"/></div><p className="ba-eyebrow">A shared direction</p><h2>Good ideas,<br/>coming together.</h2><div className="ba-progress"><span/></div><div className="ba-project-bottom"><span>Plan agreed</span><span>Next: the details</span></div></div><div className="ba-art-note"><Check size={18}/><span>A clear next step, every time.</span></div><small>Illustrative project</small></div></section><section id="how-it-works" className="ba-process ba-container"><div><p className="ba-eyebrow">From first thought to next step</p><h2>Less chasing.<br/>More moving forward.</h2></div><div className="ba-steps">{[[ClipboardList,'Tell us what you need','Start with a request. Share your idea, your priorities and the details that matter.'],[Layers3,'Keep it all together','Find your requests and follow their progress in your own account.'],[Check,'Stay on the same page','A shared view of what’s happening and what comes next.']].map(([Icon,title,text]) => <article key={title}><Icon size={22}/><h3>{title}</h3><p>{text}</p></article>)}</div></section></PublicShell>;
}
function RequestDialog({ selected, onClose, returnFocus }) {
  return <Dialog.Root open={!!selected} onOpenChange={open => { if (!open) onClose(); }}><Dialog.Portal><Dialog.Overlay className="ba-overlay"/><Dialog.Content className="ba-dialog" onCloseAutoFocus={event => { event.preventDefault(); returnFocus.current?.focus(); }}><Dialog.Title>{selected?.title}</Dialog.Title><Dialog.Description>Request details and current progress.</Dialog.Description><Dialog.Close className="ba-close" aria-label="Close request"><X size={20}/></Dialog.Close>{selected && <><div className="ba-detail-meta"><span>{selected.id}</span><Status value={selected.status}/></div><p className="ba-detail-description">{selected.description || 'No additional details.'}</p><div className="ba-detail-note"><Clock3 size={18}/><p>Updates appear here when your service team changes this request.</p></div></>}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}
function NewRequest({ open, onClose, onCreated, returnFocus }) {
  const [busy,setBusy] = useState(false), [error,setError] = useState('');
  useEffect(() => { if (open) setError(''); }, [open]);
  async function submit(event) {
    event.preventDefault(); if (busy) return;
    const form = new FormData(event.currentTarget), title = String(form.get('title')).trim(), description = String(form.get('description')).trim();
    if (!title || !description) { setError('Add a title and a few details.'); return; }
    setBusy(true); setError('');
    try { const created = await createRequest({ title, description }); onCreated(created); onClose(); }
    catch (failure) { setError(failure.message || 'We could not send your request. Please try again.'); }
    finally { setBusy(false); }
  }
  return <Dialog.Root open={open} onOpenChange={value => { if (!value && !busy) onClose(); }}><Dialog.Portal><Dialog.Overlay className="ba-overlay"/><Dialog.Content className="ba-dialog" onCloseAutoFocus={event => { event.preventDefault(); returnFocus.current?.focus(); }} onEscapeKeyDown={event => { if (busy) event.preventDefault(); }} onPointerDownOutside={event => { if (busy) event.preventDefault(); }}><Dialog.Title>Let’s make a start.</Dialog.Title><Dialog.Description>Tell us what you have in mind. Your service team will take it from here.</Dialog.Description><Dialog.Close disabled={busy} className="ba-close" aria-label="Close new request"><X size={20}/></Dialog.Close><form onSubmit={submit}><label className="ba-field">Request title<input name="title" required maxLength={120} placeholder="What can we help with?" autoComplete="off"/></label><label className="ba-field">A few details<textarea name="description" required maxLength={3000} rows={5} placeholder="Tell us about your idea, priorities or questions."/></label>{!canCreateRequest && <p className="ba-notice">Request submission is not connected yet. Please contact the business.</p>}{error && <p role="alert" className="ba-error">{error}</p>}<div className="ba-dialog-actions"><button type="button" className="ba-button ba-secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="ba-button" disabled={busy || !canCreateRequest}>{busy ? 'Sending…' : 'Send request'}</button></div></form></Dialog.Content></Dialog.Portal></Dialog.Root>;
}
function Requests({ management = false }) {
  const { currentUser } = useAuthContext();
  const user = currentUser?.user;
  return user?.id ? <AccountRequests key={user.id} user={user} management={management}/> : null;
}
function AccountRequests({ user, management }) {
  const detailTrigger = useRef(null), createTrigger = useRef(null);
  const [{ listed, created }, setRequests] = useState({ listed: [], created: [] });
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [loadAttempt, setLoadAttempt] = useState(0);
  const [search,setSearch] = useState(''), [filter,setFilter] = useState('all'), [selected,setSelected] = useState(null), [creating,setCreating] = useState(false), [notice,setNotice] = useState('');
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const listed = await listRequests();
        if (!active) return;
        const listedIds = new Set(listed.map(item => String(item.id)));
        // A list response can be older than a completed submission.
        setRequests(current => ({ listed, created: current.created.filter(item => !listedIds.has(String(item.id))) }));
      } catch (failure) {
        if (active) setError(failure?.message || 'Requests could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [loadAttempt]);
  function retry() {
    setLoading(true);
    setError('');
    setLoadAttempt(attempt => attempt + 1);
  }
  function addRequest(item) {
    const id = String(item.id);
    setRequests(current => current.listed.some(request => String(request.id) === id) ? current : {
      ...current,
      created: [item, ...current.created.filter(request => String(request.id) !== id)],
    });
    setNotice('Your request was received.');
    setFilter('all');
    setSearch('');
  }
  const items = [...created, ...listed];
  const visible = items.filter(item => (filter === 'all' || item.status === filter) && `${item.title} ${item.id}`.toLowerCase().includes(search.toLowerCase()));
  const content = <div className={`ba-requests ${management ? 'ba-management' : 'ba-container'}`}>
    <div className="ba-page-heading"><div><p className="ba-eyebrow">{management ? 'Business workspace' : 'Your client space'}</p><h1>{management ? 'A clearer view of the work.' : `Welcome back${user.name ? ', ' + user.name : ''}.`}</h1><p>{management ? 'Review incoming requests and keep your team on the same page.' : 'Everything you’re working on with us, together in one place.'}</p></div>{!management && <button className="ba-button" ref={createTrigger} onClick={() => setCreating(true)}><Plus size={18}/>New request</button>}</div>
    <div className="ba-stat-grid">{[['All requests',items.length,ClipboardList],['In progress',items.filter(item => item.status === 'active').length,Clock3],['Completed',items.filter(item => item.status === 'complete').length,Check]].map(([label,count,Icon]) => <div className="ba-stat" key={label}><div><span>{label}</span><strong>{loading ? '—' : count}</strong></div><Icon size={22}/></div>)}</div>
    <section className="ba-request-panel" aria-labelledby="requests-title"><div className="ba-panel-heading"><div><h2 id="requests-title">{management ? 'Business requests' : 'My requests'}</h2><p>A little organisation goes a long way.</p></div><label className="ba-search"><Search size={18}/><input value={search} onChange={event => setSearch(event.target.value)} aria-label="Search requests" placeholder="Find a request"/></label></div><div className="ba-filters" role="group" aria-label="Filter requests">{[['all','All requests'],['new','Received'],['active','In progress'],['complete','Completed']].map(([value,label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
    {notice && <p role="status" className="ba-notice">{notice}</p>}
    {!canListRequests && <p className="ba-notice">Requests are not connected yet. This space will be ready when the business completes setup.</p>}
    {error && <div role="alert" className="ba-error">{error}<button className="ba-button ba-secondary" onClick={retry}>Try again</button></div>}
    {loading && <p className="ba-empty" role="status">Loading your requests…</p>}
    {visible.length ? <div className="ba-request-list">{visible.map(item => <button key={item.id} className="ba-request-row" onClick={event => { detailTrigger.current = event.currentTarget; setSelected(item); }}><span className="ba-request-icon"><ClipboardList size={21}/></span><span className="ba-request-title"><strong>{item.title}</strong><small>{item.id}{management && item.customer ? ` · ${item.customer}` : ''}</small></span><Status value={item.status}/><span className="ba-view">View details</span></button>)}</div> : !loading && !error && <div className="ba-empty"><ClipboardList size={28}/><h3>{search || filter !== 'all' ? 'No matching requests' : 'A fresh start.'}</h3><p>{search || filter !== 'all' ? 'Try another search or status.' : 'Your requests will appear here once they have been submitted.'}</p></div>}
    </section>
    <RequestDialog returnFocus={detailTrigger} selected={selected} onClose={() => setSelected(null)}/><NewRequest returnFocus={createTrigger} open={creating} onClose={() => setCreating(false)} onCreated={addRequest}/>
  </div>;
  return management ? <div className="business-app">{content}</div> : <PublicShell>{content}</PublicShell>;
}
export function App() {
  return <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><CloudgateBackoffice client={cloudgate} metadata={metadata} navigation={navigation} features={features} basePath="/admin" fallback="/" publicHome={<Home/>} publicRoutes={<Route path="/account" element={<RequireAuth><Requests/></RequireAuth>}/>}><Route index element={<Requests management/>}/></CloudgateBackoffice></BrowserRouter>;
}
