import { useEffect, useRef, useState } from 'react';
import { CloudgateOwnerAccess, CloudgateOwnerBar, useCloudgateApp } from '@cloudgatedevs/cloudgate-app/react';
import { cloudgate, configured } from './services/cloudgate';
import { Modal, Reveal } from './components/Motion';

const work = [
  { number: '01', name: 'The quiet kind', category: 'BRAND STRATEGY · IDENTITY', art: 'quiet', image: 'interior', alt: 'A considered living space filled with warm natural light', line: 'A thoughtful identity for a slower way of living.', story: 'A sense of calm, made tangible. An editorial identity with warm neutrals, generous space and a quietly confident voice.', services: ['Brand strategy', 'Visual identity', 'Art direction'] },
  { number: '02', name: 'Out of office', category: 'DIGITAL DESIGN · EXPERIENCE', art: 'outside', image: 'coast', alt: 'A quiet ocean under a soft blue sky', line: 'A fresh perspective on finding your next adventure.', story: 'An invitation to step away from the ordinary. A fluid digital experience built around the simple pleasure of getting a little lost.', services: ['Digital strategy', 'Web design', 'Development'] },
  { number: '03', name: 'Small hours', category: 'ART DIRECTION · PACKAGING', art: 'hours', line: 'Good company, shared tables and a memorable first impression.', story: 'A little warmth goes a long way. Expressive typography and a sunny palette bring an independent neighborhood gathering place to life.', services: ['Visual identity', 'Packaging', 'Art direction'] },
];
function Arrow({ diagonal = false, ...props }) { return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={diagonal ? 'M6 18 18 6M6 6h12v12' : 'M4 12h16m-7-7 7 7-7 7'}/></svg>; }
function ProjectVisual({ item }) {
  return <div className={`project-visual ${item.art}`}>
    {item.image && <img src={`/images/${item.image}.webp`} alt={item.alt} width="1600" height="1066" loading="lazy"/>}
    <span className="project-number">FORMA® — SELECTED WORK / {item.number}</span>
    {item.art === 'quiet' && <span className="quiet-wordmark">The quiet<br/><em>kind.</em></span>}
    {item.art === 'outside' && <span className="outside-wordmark">out of<br/><em>office.</em><small>GO A LITTLE FURTHER.</small></span>}
    {item.art === 'hours' && <><span className="hours-caption">GOOD COMPANY.<br/>GREAT LITTLE MOMENTS.</span><span className="hours-poster"><small>YOUR NEIGHBORHOOD, A LITTLE WARMER.</small><strong>small<br/><em>hours</em><span>✳</span></strong><span>COME AS YOU ARE. STAY A LITTLE LONGER.</span></span></>}
    <span className="project-view">View project <span><Arrow diagonal/></span></span>
  </div>;
}

export function App() {
  const [menu, setMenu] = useState(false), [selected, setSelected] = useState(null);
  const [status, setStatus] = useState(''), [sending, setSending] = useState(false);
  const { profile } = useCloudgateApp();
  const menuToggle = useRef(null);
  useEffect(() => {
    const escape = event => {
      if (event.key === 'Escape' && menu) {
        setMenu(false);
        menuToggle.current?.focus();
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [menu]);
  if (/^\/backoffice\/?$/.test(location.pathname)) return <CloudgateOwnerAccess />;
  const submit = async event => {
    event.preventDefault(); setStatus('');
    const route = import.meta.env.VITE_CONTACT_ACTION;
    if (!configured || !route || !/^\/[a-zA-Z0-9/_-]+$/.test(route)) { setStatus('This contact form is not connected yet. Please contact us using the email link.'); return; }
    const values = Object.fromEntries(new FormData(event.currentTarget)); const form = event.currentTarget;
    setSending(true);
    try { await cloudgate.gateway.post(route, values); setStatus('Thank you. Your message has been sent.'); form.reset(); }
    catch { setStatus('Your message could not be sent. Please try again or contact us by email.'); }
    finally { setSending(false); }
  };
  return <div className="studio-site">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header"><a className="brand" href="#home" aria-label="Forma home">forma<span>®</span></a><span className="header-tagline">INDEPENDENT MINDS.<br/>DISTINCTIVE DESIGN.</span><button ref={menuToggle} className="menu-toggle" aria-expanded={menu} aria-controls="site-navigation" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}<span>{menu ? '−' : '+'}</span></button><nav id="site-navigation" data-open={menu} aria-label="Main navigation">{[['work','Selected work'],['about','The studio'],['contact','Let’s talk']].map(([id,label]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{label}{id === 'contact' && <Arrow diagonal/>}</a>)}</nav></header>
    {!configured && <p className="preview-note text-ink/60">WEBSITE TEMPLATE <span>/</span> Sample studio & projects</p>}
    <main id="main" tabIndex={-1}>
      <section id="home" className="hero page-motion"><div className="hero-top"><p className="eyebrow"><span className="status-dot"/> SMALL STUDIO. BIG PICTURE.</p><span className="hero-location">Thoughtful by nature.<br/>Independent by design.</span></div><h1>Ideas with<br/>a point of <em>view.</em><span className="hero-asterisk" aria-hidden="true">✳</span></h1><div className="hero-bottom"><span className="hero-index">(01 — 03)</span><p>We shape brands and digital experiences<br/>with clarity, character and a little feeling.</p><a className="circle-link" href="#work" aria-label="Explore our work"><Arrow/></a></div></section>
      <section className="work-section" id="work"><div className="section-header"><h2>Selected work <span>(03)</span></h2><p>Good people. Thoughtful projects.</p></div><div className="work-grid">{work.map(item => <Reveal as="article" className={`project project-${item.art}`} key={item.number}><button className="project-art" onClick={() => setSelected(item)} aria-haspopup="dialog" aria-label={`Read about ${item.name}`}><ProjectVisual item={item}/></button><div className="project-caption"><h3>{item.name}</h3><span>{item.category}</span></div></Reveal>)}</div></section>
      <Reveal as="section" className="about-section" id="about"><div className="section-label"><span>01 / THE STUDIO</span><span className="studio-symbol" aria-hidden="true">✳</span></div><div><h2>Good design starts<br/>with a better<br/><em>conversation.</em></h2><div className="about-copy"><p>We’re a small, independent studio for people with a point of view. Curious minds, clear thinking and a shared belief that the details make the difference.</p><p>From the first question to the final flourish, we work closely with you to make something that feels unmistakably yours.</p></div><div className="services">{['Brand strategy','Visual identity','Digital experiences','Creative direction'].map((service,index) => <div key={service}><span>0{index+1}</span><h3>{service}</h3><Arrow diagonal/></div>)}</div></div></Reveal>
      <Reveal as="section" className="approach-section"><p className="eyebrow">HOW WE GET THERE</p><h2>A considered process.<br/><em>A distinctive outcome.</em></h2><div className="approach-grid">{[['01','Find the story','We ask, listen and get to the heart of what makes your idea worth sharing.'],['02','Give it shape','We explore a clear creative direction, then build a visual world around it.'],['03','Make it real','We refine the details and bring everything together, ready for the world.']].map(([number,title,copy]) => <div key={number}><span>{number}</span><h3>{title}</h3><p>{copy}</p></div>)}</div></Reveal>
      <Reveal as="section" className="contact-section" id="contact"><div><p className="eyebrow"><span className="status-dot"/> THE NEXT GOOD THING STARTS HERE</p><h2>Something<br/>on your <em>mind?</em></h2><a className="email-link" href="mailto:hello@example.com">hello@example.com <Arrow diagonal/></a><p className="contact-note">A new idea, a fresh perspective, or simply a hello.<br/>We’d love to hear it.</p></div><form onSubmit={submit}><p className="form-intro">Tell us a little about your project.</p><div className="form-row"><div><label htmlFor="name">Your name</label><input id="name" name="name" autoComplete="name" placeholder="Alex Morgan" required maxLength={120}/></div><div><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" placeholder="alex@company.com" required maxLength={254}/></div></div><label htmlFor="message">What are you thinking?</label><textarea id="message" name="message" placeholder="A little about your idea, timeline, and what you have in mind…" required rows={4} maxLength={4000}/><button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Start a conversation'}<Arrow diagonal/></button>{status && <p className="form-status" role="status">{status}</p>}</form></Reveal>
    </main>
    <footer className="site-footer"><div className="footer-top"><a href="#home" className="brand">forma<span>®</span></a><p>Thoughtfully made.<br/>Always evolving.</p><a className="back-top" href="#home">Back to top <Arrow diagonal/></a></div><div className="footer-bottom"><span>INDEPENDENT DESIGN STUDIO</span><span>GOOD THINGS TAKE FORMA.</span><a href="/backoffice">{profile ? 'Owner access' : 'Owner sign-in'} ↗</a></div></footer>
    <CloudgateOwnerBar />
    <Modal open={!!selected} onClose={() => setSelected(null)} titleId="project-title" className="project-dialog">{selected && <><ProjectVisual item={selected}/><div className="project-body"><p className="eyebrow">SELECTED WORK / {selected.number}</p><h2 id="project-title">{selected.name}</h2><p className="project-lead">{selected.line}</p><p className="project-detail">{selected.story} This sample project illustrates a case study; replace it with your own work and story.</p><div className="project-services"><span>THE SCOPE</span><div>{selected.services.map(service => <span key={service}>{service}</span>)}</div></div><a href="#contact" className="project-cta" onClick={() => setSelected(null)}>Have something in mind? <Arrow diagonal/></a></div></>}</Modal>
  </div>;
}
