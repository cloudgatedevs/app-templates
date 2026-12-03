import { useState } from 'react';
import { CloudgateOwnerAccess, CloudgateOwnerBar, useCloudgateApp } from '@cloudgatedevs/cloudgate-app/react';
import { cloudgate, configured } from './services/cloudgate';

const work = [
  { number: '01', name: 'The quiet kind', category: 'BRAND IDENTITY', art: 'quiet', line: 'A thoughtful identity for a slower way of living.', symbol: 'q' },
  { number: '02', name: 'Out of office', category: 'DIGITAL EXPERIENCE', art: 'outside', line: 'A fresh perspective on finding your next adventure.', symbol: 'oo' },
  { number: '03', name: 'Small hours', category: 'ART DIRECTION', art: 'hours', line: 'Good company, shared tables and a memorable first impression.', symbol: 's' },
];
export function App() {
  const [menu, setMenu] = useState(false), [expanded, setExpanded] = useState(null);
  const [status, setStatus] = useState(''), [sending, setSending] = useState(false);
  const { profile } = useCloudgateApp();
  if (/^\/backoffice\/?$/.test(location.pathname)) return <CloudgateOwnerAccess />;
  const submit = async event => {
    event.preventDefault(); setStatus('');
    const route = import.meta.env.VITE_CONTACT_ACTION;
    if (!configured || !route || !/^\/[a-zA-Z0-9/_-]+$/.test(route)) { setStatus('This contact form is not connected yet. Please use the email link below.'); return; }
    const values = Object.fromEntries(new FormData(event.currentTarget)); const form = event.currentTarget;
    setSending(true);
    try { await cloudgate.gateway.post(route, values); setStatus('Thank you. Your message has been sent.'); form.reset(); }
    catch { setStatus('Your message could not be sent. Please try again or contact us by email.'); }
    finally { setSending(false); }
  };
  return <div className="studio-site">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header"><a className="brand" href="#home" aria-label="Forma home">forma<span>®</span></a><button className="menu-toggle" aria-expanded={menu} aria-controls="site-navigation" onClick={() => setMenu(!menu)}>{menu ? 'Close' : 'Menu'}</button><nav id="site-navigation" data-open={menu} aria-label="Main navigation">{[['work','Our work'],['about','The studio'],['contact','Let’s talk ↗']].map(([id,label]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>{label}</a>)}</nav></header>
    {!configured && <p className="preview-note text-ink/60">Website template preview · Sample studio and projects</p>}
    <main id="main"><section id="home" className="hero"><div className="hero-top"><p className="eyebrow"><span className="status-dot"/> INDEPENDENT DESIGN STUDIO</p><span className="hero-location">Based everywhere.<br/>Connected by good ideas.</span></div><h1>Good things<br/>take <span>forma.</span><sup>✳</sup></h1><div className="hero-bottom"><p>We turn thoughtful ideas into brands<br/>and digital experiences that feel right.</p><a className="circle-link" href="#work" aria-label="Explore our work">↓</a></div></section>
      <section className="work-section" id="work"><div className="section-header"><h2>Selected work<span> (03)</span></h2><p>A few things we’ve put our hearts into.</p></div><div className="work-grid">{work.map(item => <article className={`project project-${item.art}`} key={item.number}><button className={`project-art ${item.art}`} onClick={() => setExpanded(expanded === item.number ? null : item.number)} aria-expanded={expanded === item.number} aria-label={`Read about ${item.name}`}><span className="project-number">{item.number} / SELECTED WORK</span><div className="art-mark">{item.symbol}</div><span className="art-tag">{item.name}</span><span className="art-arrow">↗</span></button><div className="project-caption"><h3>{item.name}</h3><span>{item.category}</span></div>{expanded === item.number && <p className="project-detail">{item.line} This sample project illustrates a case study; replace it with your own work and story.</p>}</article>)}</div></section>
      <section className="about-section" id="about"><p className="eyebrow">SMALL STUDIO. OPEN MINDS.</p><div><h2>We like things<br/>with a little <em>feeling.</em></h2><p>Clear thinking. Honest conversations. A healthy curiosity about what comes next. We work closely with people who care about what they’re making.</p><div className="services"><span>Brand strategy</span><span>Visual identity</span><span>Web design</span><span>Creative direction</span></div></div></section>
      <section className="contact-section" id="contact"><div><p className="eyebrow">GOT SOMETHING IN MIND?</p><h2>Let’s make<br/>a good thing.</h2><a className="email-link" href="mailto:hello@example.com">hello@example.com ↗</a><p className="contact-note">Tell us a little about your idea. We’d love to hear it.</p></div><form onSubmit={submit}><label htmlFor="name">Your name</label><input id="name" name="name" autoComplete="name" required maxLength={120}/><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" required maxLength={254}/><label htmlFor="message">What are you thinking?</label><textarea id="message" name="message" required rows={3} maxLength={4000}/><button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Start a conversation'}<span>↗</span></button>{status && <p role="status">{status}</p>}</form></section>
    </main>
    <footer className="site-footer"><a className="brand" href="#home">forma<span>®</span></a><span>Thoughtfully made. Always evolving.</span><a href="/backoffice">{profile ? 'Owner access' : 'Owner sign-in'} ↗</a></footer>
    <CloudgateOwnerBar />
  </div>;
}
