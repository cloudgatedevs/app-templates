import { useEffect, useState } from 'react';
import { ArrowRight, BookmarkSimple, Clock, House, MagnifyingGlass, MapPin, SignIn, User, UserCircle, X } from '@phosphor-icons/react';
import { CloudgateOwnerAccess, CloudgateOwnerBar, useCloudgateApp } from '@cloudgatedevs/cloudgate-app/react';
import { configured, webPush } from './services/cloudgate';
import { CustomerInbox } from './CustomerInbox';
import { InstallApp } from './InstallApp';
import { Modal, Page, Reveal } from './components/Motion';
import { Button, Input } from './components/ui';
import { CloudgateAccess } from './components/CloudgateAccess';

const experiences = [
  { id: 'room-to-create', category: 'Workshops', title: 'A little room to create', detail: 'A hands-on ceramics workshop for curious makers of all levels.', duration: '2 hr', location: 'The garden studio', image: 'clarity-workshop', alt: 'Handmade ceramics on a sunlit studio worktable', story: 'Put your phone away, roll up your sleeves and enjoy making something with your hands. A calm, welcoming space to try something new, with a little guidance along the way.', steps: ['A warm welcome and a short introduction to clay.', 'Time to explore, shape and create at your own pace.', 'A good conversation and something to be proud of.'] },
  { id: 'coastal-morning', category: 'Outdoors', title: 'Morning by the coast', detail: 'A fresh perspective, a little sea air and nowhere to rush.', duration: '3 hr', location: 'The coastal trail', image: 'clarity-coast', alt: 'A quiet coastal path above a calm blue sea', story: 'Take the scenic route. Follow the coastline, pause for the view and find a little space in your weekend. Come as you are and go at your own pace.', steps: ['Meet at the start of the coastal path.', 'An easy walk with plenty of time to take it in.', 'Finish with coffee and a view worth staying for.'] },
  { id: 'creative-table', category: 'Workshops', title: 'The creative table', detail: 'Good company, a shared table and a little creative curiosity.', duration: '2 hr', location: 'The garden studio', image: 'clarity-workshop', alt: 'A warm and welcoming ceramics studio', story: 'A place to get together and make something your own. Share a table with like-minded people, learn a few simple techniques and enjoy the process.', steps: ['Settle in and meet the people around your table.', 'A guided creative session with room to experiment.', 'Share what you made and take home a fresh idea.'] },
];
const tabs = [['home','Home',House], ['explore','Explore',MagnifyingGlass], ['saved','Saved',BookmarkSimple], ['account','Profile',User]];
const readTab = () => location.hash.slice(1) === 'profile' ? 'account' : location.hash.slice(1) || 'home';
const storageKey = 'luma-saved-experiences-v1';
function useSaved() {
  const [saved,setSaved] = useState(() => {
    try { const ids = JSON.parse(localStorage.getItem(storageKey) || '[]'); return Array.isArray(ids) ? ids.filter(id => experiences.some(item => item.id === id)) : []; }
    catch { return []; }
  });
  const [persistent,setPersistent] = useState(true);
  useEffect(() => { try { localStorage.setItem(storageKey,JSON.stringify(saved)); } catch { setPersistent(false); } },[saved]);
  const toggle = id => setSaved(current => current.includes(id) ? current.filter(value => value !== id) : [...current,id]);
  return { saved,toggle,persistent };
}
function SaveButton({ item, saved, toggle }) {
  return <button className="save-button" aria-label={saved ? 'Remove ' + item.title + ' from saved' : 'Save ' + item.title} aria-pressed={saved} onClick={() => toggle(item.id)}><BookmarkSimple size={21} weight={saved ? 'fill' : 'regular'}/></button>;
}
function ExperienceRow({ item, open, saved, toggle }) {
  return <article className="experience-row"><button className="experience-open" onClick={() => open(item)} aria-label={'View ' + item.title}><img src={'/images/' + item.image + '.webp'} alt={item.alt} width="180" height="140" loading="lazy"/><span><strong>{item.title}</strong><small>{item.category === 'Workshops' ? 'Workshop' : item.category}<span aria-hidden="true"> · </span>{item.duration}</small></span></button><SaveButton item={item} saved={saved} toggle={toggle}/></article>;
}
function ExperienceCard({ item, open, saved, toggle }) {
  return <article className="experience-card"><button className="card-open" aria-label={'View ' + item.title} onClick={() => open(item)}><img src={'/images/' + item.image + '.webp'} alt={item.alt} width="700" height="425" loading="lazy"/><span className="card-copy"><span className="eyebrow">{item.category === 'Workshops' ? 'Workshop' : item.category}</span><strong>{item.title}</strong><span>{item.detail}</span><small>{item.duration} · {item.location}</small></span></button><SaveButton item={item} saved={saved} toggle={toggle}/></article>;
}
function EmptyState({ saved = false, reset }) {
  return <div className="empty-state">{saved ? <BookmarkSimple size={34} weight="light"/> : <MagnifyingGlass size={34} weight="light"/>}<h2>{saved ? 'Keep the good things close.' : 'Nothing here just yet.'}</h2><p>{saved ? 'Tap a bookmark to save an experience for later.' : 'Try a different search or explore all experiences.'}</p>{saved ? <a className="ui-button" href="#explore">Find something you’ll love <ArrowRight size={18}/></a> : <Button variant="outline" onClick={reset}>Clear filters</Button>}</div>;
}

export function App() {
  const [tab,setTab] = useState(readTab), [filter,setFilter] = useState('All'), [query,setQuery] = useState(''), [selected,setSelected] = useState(null), [accountError,setAccountError] = useState('');
  const { saved,toggle,persistent } = useSaved();
  const app = useCloudgateApp();
  const userId = app.profile?.id;
  useEffect(() => {
    if (configured && !app.loading) return app.client.auth.startSessionMonitor();
  }, [app.client, app.loading]);
  useEffect(() => {
    // Restore only an existing opt-in, even if the customer never visits Profile.
    if (!configured || app.loading || app.error) return;
    // Profile already checks both the subscription and its display state.
    if (readTab() !== 'account' || !userId) void webPush.check(userId, false);
    const renew = () => void webPush.check(userId, false);
    window.addEventListener('online', renew);
    const interval = setInterval(renew, 24 * 60 * 60 * 1000);
    return () => { window.removeEventListener('online', renew); clearInterval(interval); };
  }, [app.loading, app.error, userId]);
  useEffect(() => {
    const update = () => {
      setTab(readTab());
      window.scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
    };
    window.addEventListener('hashchange',update);
    return () => window.removeEventListener('hashchange',update);
  },[]);
  if (/^\/backoffice\/?$/.test(location.pathname)) return <CloudgateOwnerAccess/>;
  const owner = import.meta.env.VITE_CLOUDGATE_BUILD_PREVIEW !== 'true' && (app.can('backoffice.developer.access') || app.can('backoffice.agents.access'));
  const searching = query.trim() !== '' || filter !== 'All';
  const shown = experiences.filter(item => (filter === 'All' || item.category === filter) && (item.title + ' ' + item.detail + ' ' + item.category).toLowerCase().includes(query.trim().toLowerCase()));
  const reset = () => { setQuery(''); setFilter('All'); };
  return <div className={'customer-app' + (owner ? ' has-owner' : '')}>
    <a href="#main" className="skip-link" onClick={event => { event.preventDefault(); document.getElementById('main').focus(); }}>Skip to content</a>
    <header className="app-header"><div className="app-container header-inner"><a className="wordmark" href="#home" aria-label="Luma home">luma</a><span className="header-tagline">Good things, closer to you.</span><a href="#account" className="account-link" aria-label="Your profile">{app.profile ? <span className="avatar-initial">{app.profile.name?.[0] || <UserCircle size={24}/>}</span> : <img src="/images/clarity-avatar.webp" alt="" width="40" height="40"/>}</a></div></header>
    <main id="main" className="app-container" tabIndex={-1}>
      <Page transitionKey={tab}>
        {(tab === 'home' || tab === 'explore') && <>
          <section className="welcome"><h1>{tab === 'home' ? <>Find your next<br className="mobile-break"/> good thing.</> : 'A little more to explore.'}</h1><p>{tab === 'home' ? 'Discover creative, outdoor and wellness experiences near you.' : 'Follow your curiosity. Find something that feels like you.'}</p></section>
          <div className="discovery-controls"><div className="search-field"><MagnifyingGlass size={21}/><Input type="search" aria-label="Search experiences" placeholder="Search experiences" value={query} onChange={event => setQuery(event.target.value)}/>{query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={18}/></button>}</div><div className="filters" aria-label="Experience categories">{['All','Workshops','Outdoors'].map(name => <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}</div></div>
          {tab === 'home' && !searching ? <div className="home-grid">
            <button className="featured-experience" onClick={() => setSelected(experiences[0])} aria-label="View A little room to create"><img src="/images/clarity-workshop.webp" alt={experiences[0].alt} width="1398" height="850" fetchpriority="high"/><span className="feature-copy"><span className="eyebrow">Workshop</span><strong>A little room to create</strong><span>{experiences[0].detail}</span><ArrowRight size={21}/></span></button>
            <section className="weekend-section"><div className="section-heading"><h2>Made for your weekend</h2><a href="#explore" className="desktop-link" aria-label="Explore all experiences"><ArrowRight size={20}/></a></div><div className="experience-list">{experiences.slice(1).map(item => <ExperienceRow key={item.id} item={item} open={setSelected} saved={saved.includes(item.id)} toggle={toggle}/>)}</div><div className="desktop-note"><p>A little time for yourself.</p><span>No big plans needed. Just a little curiosity.</span><a href="#explore">Explore the collection <ArrowRight size={18}/></a></div></section>
          </div> : <section className="results-section" aria-label="Experiences"><p className="results-count" role="status">{shown.length} {shown.length === 1 ? 'experience' : 'experiences'} to explore</p>{shown.length ? <div className="experience-grid">{shown.map((item,index) => <Reveal key={item.id} delay={index * .035}><ExperienceCard item={item} open={setSelected} saved={saved.includes(item.id)} toggle={toggle}/></Reveal>)}</div> : <EmptyState reset={reset}/>}</section>}
        </>}
        {tab === 'saved' && <section className="saved-page"><div className="welcome"><h1>Your good things.</h1><p>A little collection of things to look forward to.</p></div><p className="saved-note">{persistent ? 'Saved on this device.' : 'Saved for this visit. Device storage is unavailable.'}</p>{saved.length ? <div className="experience-grid">{experiences.filter(item => saved.includes(item.id)).map(item => <ExperienceCard key={item.id} item={item} open={setSelected} saved toggle={toggle}/>)}</div> : <EmptyState saved/>}</section>}
        {tab === 'account' && <section className="account-page"><div className="welcome"><h1>Your space.</h1><p>A little more personal. A little more you.</p></div>{app.loading ? <p role="status">Checking your session…</p> : <div className="account-card"><UserCircle size={48} weight="light"/>{app.profile ? <><h2>{app.profile.name} {app.profile.surname}</h2><p>{app.profile.email}</p><Button variant="outline" onClick={() => app.signOut().catch(error => setAccountError(error.message))}>Sign out</Button></> : <><h2>Make yourself at home.</h2><p>Sign in to your account and pick up where you left off.</p>{configured ? <Button onClick={() => Promise.resolve(app.signIn()).catch(error => setAccountError(error.message))}>Sign in <SignIn size={19}/></Button> : <p className="connection-note">Sign-in will be available when this app is connected to Cloudgate.</p>}</>}</div>}{(accountError || app.error) && <p className="account-error" role="alert">{accountError || app.error.message}</p>}</section>}
        {!['home','explore','saved','account'].includes(tab) && <section className="empty-state"><h1>Page not found</h1><p>Let’s get you back to something good.</p><a className="ui-button" href="#home">Go home <ArrowRight size={18}/></a></section>}
      </Page>
      {tab === 'account' && userId && <CustomerInbox key={userId} userId={userId} />}
      <InstallApp visible={tab === 'account'}/>
      <footer className="page-footer"><span>Sample experiences from Luma</span></footer>
    </main>
    <nav className="bottom-nav" aria-label="Main navigation"><div>{tabs.map(([key,label,Icon]) => <a key={key} href={'#' + key} aria-current={tab === key ? 'page' : undefined}><Icon size={23} weight={tab === key ? 'fill' : 'regular'}/><span>{label}</span></a>)}</div></nav>
    <CloudgateAccess floating/>
    <CloudgateOwnerBar/>
    <Modal open={!!selected} onClose={() => setSelected(null)} titleId="experience-title" className="detail-dialog">{close => selected && <><img className="modal-image" src={'/images/' + selected.image + '.webp'} alt={selected.alt}/><div className="modal-body"><p className="eyebrow">{selected.category === 'Workshops' ? 'Workshop' : selected.category}</p><h2 id="experience-title">{selected.title}</h2><div className="experience-meta"><span><Clock size={17}/>{selected.duration}</span><span><MapPin size={17}/>{selected.location}</span></div><p>{selected.story}</p><h3>A little of what to expect</h3><ul className="experience-steps">{selected.steps.map(step => <li key={step}><ArrowRight size={15}/><span>{step}</span></li>)}</ul><div className="detail-actions"><Button onClick={() => toggle(selected.id)} aria-pressed={saved.includes(selected.id)}><BookmarkSimple size={18} weight={saved.includes(selected.id) ? 'fill' : 'regular'}/>{saved.includes(selected.id) ? 'Saved to your collection' : 'Save experience'}</Button><Button variant="outline" onClick={close}>Done</Button></div><p className="sample-note">A sample experience. Replace with your own collection.</p></div></>}</Modal>
  </div>;
}
