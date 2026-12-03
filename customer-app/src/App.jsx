import { useEffect, useState } from 'react';
import { CloudgateOwnerAccess, CloudgateOwnerBar, useCloudgateApp } from '@cloudgatedevs/cloudgate-app/react';
import { configured } from './services/cloudgate';
import { InstallApp } from './InstallApp';
import { Modal, Reveal } from './components/Motion';

const experiences = [
  { id: 'slow-mornings', category: 'Wellbeing', title: 'A little space to breathe', detail: 'Small rituals for a calmer morning. Make room for what matters to you.', label: '10 MIN READ', image: 'forest', alt: 'Morning sunlight falling across a forest trail', steps: ['Leave your phone behind for a moment.', 'Find a green space, however small.', 'Notice three things you usually walk past.'] },
  { id: 'around-you', category: 'Community', title: 'Good things, close to home', detail: 'Sometimes a new perspective starts with a familiar place. Take the long way to your favorite coffee shop, say hello, and see where the day takes you.', label: 'COMMUNITY GUIDE', image: 'coffee', alt: 'Fresh coffee prepared for a slow morning', steps: ['Choose a local place you have been meaning to visit.', 'Bring a friend, or make room for a new conversation.', 'Make it a little ritual worth repeating.'] },
  { id: 'make-time', category: 'Learning', title: 'Make time for something new', detail: 'Follow your curiosity. Start small, learn at your pace, and enjoy the process. You do not need a perfect plan to begin.', label: 'GET INSPIRED', image: 'learning', focalPoint: '70% 50%', alt: 'A reading lamp against a soft green wall', steps: ['Pick a subject that makes you curious.', 'Set aside fifteen minutes, just for you.', 'Write down one thing you want to try next.'] },
];
function Icon({ name, ...props }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/></>,
    explore: <><circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6z"/></>,
    account: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
    arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
    leaf: <><path d="M20 4C8 2 2 9 6 16s15 4 14-12Z"/><path d="m4 21 10-11"/></>,
    people: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m3 9v-2a6 6 0 0 0-2-4"/></>,
    book: <><path d="M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-2-1-6-2-10 1Zm0 0v15"/></>,
  };
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
const tabs = [['home', 'Home'], ['explore', 'Explore'], ['account', 'You']];

export function App() {
  const [tab, setTab] = useState(location.hash.slice(1) || 'home');
  const [filter, setFilter] = useState('All'), [selected, setSelected] = useState(null), [accountError, setAccountError] = useState('');
  const app = useCloudgateApp();
  useEffect(() => {
    const update = () => {
      setTab(location.hash.slice(1) || 'home');
      window.scrollTo({ top: 0, behavior: 'instant' });
      requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }));
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  if (/^\/backoffice\/?$/.test(location.pathname)) return <CloudgateOwnerAccess />;
  const shown = experiences.filter(item => filter === 'All' || item.category === filter);
  const owner = import.meta.env.VITE_CLOUDGATE_BUILD_PREVIEW !== 'true' && (app.can('backoffice.developer.access') || app.can('backoffice.agents.access'));
  return <div className={`customer-app ${owner ? 'has-owner' : ''}`}>
    <a href="#main" className="skip-link" onClick={event => { event.preventDefault(); document.getElementById('main').focus(); }}>Skip to content</a>
    <header className="app-header">
      <a className="wordmark" href="#home" aria-label="Luma home"><span className="brand-symbol" aria-hidden="true">✳</span>luma<span className="wordmark-dot">.</span></a>
      <span className="edition">A little more everyday.</span>
      <a href="#account" className="account-link"><span>Your space</span><span className="avatar" aria-label="Your account">{app.profile?.name?.[0] || <Icon name="account" />}</span></a>
    </header>
    {!configured && <div className="preview-note text-ink/60">CUSTOMER APP TEMPLATE <span> / </span> Sample content</div>}
    <main id="main" tabIndex={-1}>
      <div className="page-motion" key={tab}>
        {tab === 'home' && <>
          <section className="welcome">
            <div className="welcome-copy"><p className="eyebrow"><span className="status-dot"/> YOUR EVERYDAY, REIMAGINED</p><h1>Make room<br/>for <em>good things.</em></h1><p className="intro">A little inspiration. A new connection.<br/>More of what makes you feel like you.</p><a className="primary" href="#explore" onClick={() => setFilter('All')}>Find your inspiration <Icon name="arrow"/></a><div className="welcome-footnote"><span className="mini-mark">✳</span><p>Small moments.<br/><strong>A little more possibility.</strong></p></div></div>
            <button className="hero-feature" onClick={() => setSelected(experiences[0])} aria-label="Read A little space to breathe">
              <img src="/images/forest.webp" alt="Sunlight spilling onto a quiet forest path" width="1600" height="1066" fetchPriority="high"/>
              <span className="feature-label"><span className="status-dot"/> THE SLOW EDIT · 01</span>
              <span className="feature-copy"><small>LESS NOISE. MORE NATURE.</small><strong>A fresh<br/>perspective.</strong><span className="feature-bottom">Your next good thing is closer than you think.<span className="round-arrow"><Icon name="arrow"/></span></span></span>
            </button>
          </section>
          <Reveal as="section" className="quick-section"><div className="section-heading"><h2>Where will today take you?</h2><span className="subtle">A space for every side of you</span></div><div className="quick-grid">{[['Wellbeing','A moment for yourself','leaf'],['Community','Find your people','people'],['Learning','Follow your curiosity','book']].map(([name, description, icon]) => <a key={name} href="#explore" onClick={() => setFilter(name)}><span className="quick-icon"><Icon name={icon}/></span><div><h3>{name}</h3><p>{description}</p></div><Icon name="arrow"/></a>)}</div></Reveal>
        </>}
        {(tab === 'home' || tab === 'explore') && <Reveal as="section" className={`explore-section ${tab === 'explore' ? 'explore-page' : ''}`}>
          <div className="section-heading"><div><p className="eyebrow">CURATED WITH CARE</p>{tab === 'explore' ? <h1>Follow your <em>curiosity.</em></h1> : <h2>A little inspiration</h2>}</div>{tab === 'home' && <a className="text-link" href="#explore" onClick={() => setFilter('All')}>View the collection <Icon name="arrow"/></a>}</div>
          {tab === 'explore' && <><p className="intro">Fresh perspectives for whatever you’re in the mood for.</p><div className="filters" aria-label="Explore categories">{['All','Wellbeing','Community','Learning'].map(name => <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}</div><p className="results-count" role="status">{shown.length} {shown.length === 1 ? 'story' : 'stories'} to explore</p></>}
          <div className="cards" key={tab === 'explore' ? filter : 'all'}>{(tab === 'home' ? experiences : shown).map((item, index) => <button className="experience" key={item.id} style={{ '--item-index': index }} onClick={() => setSelected(item)}><div className="card-art"><img src={`/images/${item.image}.webp`} alt={item.alt} style={{objectPosition:item.focalPoint}} width="600" height="440" loading="lazy"/><span className="category-tag">{item.category}</span><span className="card-open" aria-hidden="true">↗</span></div><div className="card-copy"><p className="eyebrow">{item.label}</p><h3>{item.title}</h3><p className="card-description">{item.detail}</p></div></button>)}</div>
        </Reveal>}
        {tab === 'home' && <Reveal className="daily-note"><span className="note-symbol" aria-hidden="true">✳</span><div><p className="eyebrow">A SMALL REMINDER</p><h2>You don’t need a big plan.<br/>Just a little <em>curiosity.</em></h2></div><a className="text-link" href="#explore" onClick={() => setFilter('All')}>See what’s out there <Icon name="arrow"/></a></Reveal>}
        {tab === 'account' && <section className="account-page"><p className="eyebrow">A PLACE FOR YOU</p><h1>Your little<br/><em>corner of luma.</em></h1><p className="intro">Make yourself at home.</p>{app.loading ? <p role="status">Checking your session…</p> : <div className="account-card"><div className="avatar large">{app.profile?.name?.[0] || <Icon name="account" width="28" height="28"/>}</div>{app.profile ? <><h2>{app.profile.name} {app.profile.surname}</h2><p>{app.profile.email}</p><button className="primary" onClick={() => app.signOut().catch(e => setAccountError(e.message))}>Sign out <Icon name="arrow"/></button></> : <><h2>A space that feels like you.</h2><p>Sign in to your account and pick up where you left off.</p>{configured ? <button className="primary" onClick={app.signIn}>Sign in <Icon name="arrow"/></button> : <p className="subtle">Sign-in will be available when this app is connected to Cloudgate.</p>}</>}</div>}{(accountError || app.error) && <p role="alert">{accountError || app.error.message}</p>}</section>}
        {!['home','explore','account'].includes(tab) && <section className="account-page"><p className="eyebrow">A SMALL DETOUR</p><h1>Page not found</h1><a className="primary" href="#home">Go home <Icon name="arrow"/></a></section>}
      </div>
      <InstallApp visible={tab === 'account'} />
      <footer className="page-footer"><a className="wordmark" href="#home">luma.</a><span>Good things start here.</span><a href="/backoffice">Owner access ↗</a></footer>
    </main>
    <nav className="bottom-nav" aria-label="Main navigation">{tabs.map(([key, label]) => <a key={key} href={`#${key}`} aria-current={tab === key ? 'page' : undefined}><Icon name={key}/><span>{label}</span></a>)}</nav>
    <CloudgateOwnerBar />
    <Modal open={!!selected} onClose={() => setSelected(null)} titleId="story-title" className="detail-dialog">{selected && <><div className="modal-image"><img src={`/images/${selected.image}.webp`} alt={selected.alt} style={{objectPosition:selected.focalPoint}} width="600" height="300"/></div><div className="modal-body"><p className="eyebrow">{selected.category} <span> / </span> {selected.label}</p><h2 id="story-title">{selected.title}</h2><p>{selected.detail}</p><h3>A little place to start</h3><ol className="story-steps">{selected.steps.map((step, index) => <li key={step}><span>0{index + 1}</span>{step}</li>)}</ol><p className="sample-note">A sample story from the Luma collection.</p></div></>}</Modal>
  </div>;
}
