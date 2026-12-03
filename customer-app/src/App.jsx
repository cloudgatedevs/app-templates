import { useEffect, useRef, useState } from 'react';
import { CloudgateOwnerAccess, CloudgateOwnerBar, useCloudgateApp } from '@cloudgatedevs/cloudgate-app/react';
import { configured } from './services/cloudgate';
import { InstallApp } from './InstallApp';

const experiences = [
  { id: 'slow-mornings', category: 'Wellbeing', title: 'A little space to breathe', detail: 'Small rituals for a calmer morning. Make room for what matters to you.', label: '10 MIN READ', art: 'morning' },
  { id: 'around-you', category: 'Community', title: 'Good things, close to home', detail: 'Find inspiration in your neighborhood and make everyday connections.', label: 'COMMUNITY GUIDE', art: 'community' },
  { id: 'make-time', category: 'Learning', title: 'Make time for something new', detail: 'Follow your curiosity. Start small, learn at your pace, and enjoy the process.', label: 'GET INSPIRED', art: 'learning' },
];
function Icon({ name }) {
  const paths = { home: <><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/></>, explore: <><circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/></>, account: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></> };
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{paths[name]}</svg>;
}
export function App() {
  const [tab, setTab] = useState(location.hash.slice(1) || 'home'), [filter, setFilter] = useState('All'), [selected, setSelected] = useState(null);
  const [accountError, setAccountError] = useState('');
  const app = useCloudgateApp(); const detail = useRef(null);
  useEffect(() => { const update = () => setTab(location.hash.slice(1) || 'home'); window.addEventListener('hashchange', update); return () => window.removeEventListener('hashchange', update); }, []);
  useEffect(() => { if (selected) detail.current?.showModal(); }, [selected]);
  if (/^\/backoffice\/?$/.test(location.pathname)) return <CloudgateOwnerAccess />;
  const shown = experiences.filter(item => filter === 'All' || item.category === filter);
  const owner = import.meta.env.VITE_CLOUDGATE_BUILD_PREVIEW !== 'true' && (app.can('backoffice.developer.access') || app.can('backoffice.agents.access'));
  return <div className={`customer-app ${owner ? 'has-owner' : ''}`}>
    <a href="#main" className="skip-link" onClick={event => { event.preventDefault(); document.getElementById("main").focus(); }}>Skip to content</a>
    <header className="app-header"><a className="wordmark" href="#home"><span className="brand-symbol">l</span>luma<span className="wordmark-dot">.</span></a><div className="header-right"><span className="edition">A little more everyday.</span><a href="#account" className="avatar" aria-label="Your account">{app.profile?.name?.[0] || <Icon name="account" />}</a></div></header>
    {!configured && <div className="preview-note text-ink/60">Template preview · Example content</div>}
    <main id="main" tabIndex={-1}>
      {tab === 'home' && <><section className="welcome"><div><p className="eyebrow">YOUR SPACE, YOUR PACE</p><h1>More of what<br/>makes you, <em>you.</em></h1><p className="intro">A place to discover, connect and find your next good thing.</p><a className="primary" href="#explore">Find your inspiration <span>↗</span></a></div><div className="hero-art" role="img" aria-label="Abstract sun rising over a green landscape"><div className="sun"/><div className="hill hill-one"/><div className="hill hill-two"/><span className="art-caption">MAKE ROOM<br/>FOR YOURSELF.</span><span className="art-star">✳</span></div></section>
        <section className="quick-section"><div className="section-heading"><h2>Start somewhere good</h2><a href="#explore">Explore all ↗</a></div><div className="quick-grid">{[['Wellbeing','A moment for yourself','◌'],['Community','Find your people','◎'],['Learning','Follow your curiosity','✳']].map(([name,description,symbol]) => <a key={name} href="#explore" onClick={() => setFilter(name)}><span className="quick-icon">{symbol}</span><div><h3>{name}</h3><p>{description}</p></div><span>↗</span></a>)}</div></section>
      </>}
      {(tab === 'home' || tab === 'explore') && <section className="explore-section"><div className="section-heading"><div>{tab === 'explore' && <p className="eyebrow">FOLLOW YOUR CURIOSITY</p>}<h2>{tab === 'explore' ? 'Find your next good thing.' : 'A little inspiration'}</h2></div>{tab === 'home' && <span className="subtle">Handpicked for your day</span>}</div>{tab === 'explore' && <div className="filters" aria-label="Explore categories">{['All','Wellbeing','Community','Learning'].map(name => <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}</div>}<div className="cards">{(tab === 'home' ? experiences : shown).map(item => <button className="experience" key={item.id} onClick={() => setSelected(item)}><div className={`card-art ${item.art}`}><span>{item.art === 'morning' ? '◒' : item.art === 'community' ? '◉' : '✳'}</span><small>{item.category}</small></div><div className="card-copy"><p className="eyebrow">{item.label}</p><h3>{item.title}</h3><span className="card-arrow">↗</span></div></button>)}</div></section>}
      {tab === 'account' && <section className="account-page"><p className="eyebrow">A PLACE FOR YOU</p><h1>Your account.</h1>{app.loading ? <p role="status">Checking your session…</p> : app.profile ? <><div className="account-card"><div className="avatar large">{app.profile.name?.[0] || 'U'}</div><h2>{app.profile.name} {app.profile.surname}</h2><p>{app.profile.email}</p><button className="primary" onClick={() => app.signOut().catch(e => setAccountError(e.message))}>Sign out</button></div></> : <div className="account-card"><h2>Make yourself at home.</h2><p>Sign in to your account and pick up where you left off.</p>{configured ? <button className="primary" onClick={app.signIn}>Sign in</button> : <p className="subtle">Sign-in will be available when this app is connected to Cloudgate.</p>}</div>}{(accountError || app.error) && <p role="alert">{accountError || app.error.message}</p>}</section>}
      {!['home','explore','account'].includes(tab) && <section className="account-page"><h1>Page not found</h1><a href="#home">Go home</a></section>}
      <InstallApp visible={tab === 'account'} />
      <footer className="page-footer"><span>Good things start here.</span><span>luma.</span></footer>
    </main>
    <nav className="bottom-nav" aria-label="Main navigation">{[['home','Home'],['explore','Explore'],['account','You']].map(([key,label]) => <a key={key} href={`#${key}`} aria-current={tab === key ? 'page' : undefined}><Icon name={key}/><span>{label}</span></a>)}</nav>
    <CloudgateOwnerBar />
    <dialog ref={detail} className="detail-dialog" onClose={() => setSelected(null)}>{selected && <><button className="close-detail" onClick={() => detail.current.close()} aria-label="Close details">×</button><p className="eyebrow">{selected.category}</p><h2>{selected.title}</h2><p>{selected.detail}</p><p className="subtle">Example editorial content from the Customer App starter.</p></>}</dialog>
  </div>;
}
