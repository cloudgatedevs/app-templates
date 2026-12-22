import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, CheckCircle, List, X } from '@phosphor-icons/react';
import { CloudgateOwnerAccess, CloudgateOwnerBar } from '@cloudgatedevs/cloudgate-app/react';
import { cloudgate, configured, inboxEnabled } from './services/cloudgate';
import { Modal, Page, Reveal } from './components/Motion';
import { Button, Input } from './components/ui';
import { CloudgateAccess } from './components/CloudgateAccess';
import { WebsiteInbox } from './components/WebsiteInbox';

const projects = [
  { id: 'rivermere', name: 'Rivermere House', category: 'Brand & website', image: 'clarity-architecture', alt: 'Pale concrete and timber architecture in the afternoon sun', intro: 'A thoughtful identity for a different pace of life.', story: 'Warm materials, open spaces and a clear point of view. A considered brand and digital experience for a place that invites you to slow down.', services: ['Brand strategy', 'Visual identity', 'Web design'] },
  { id: 'daily', name: 'Everyday Objects', category: 'Art direction & identity', image: 'clarity-objects', alt: 'A handmade ceramic vase and bowl in soft natural light', intro: 'Simple things. Beautifully considered.', story: 'An understated identity that gives the objects room to speak. Natural textures and a careful balance of type and space bring a small collection to life.', services: ['Art direction', 'Visual identity', 'Digital design'] },
];
const services = [
  ['Brand strategy', 'A clear direction, grounded in who you are and what you want to change.'],
  ['Visual identity', 'A distinctive, considered expression of your brand, down to the last detail.'],
  ['Digital experiences', 'Thoughtful websites and apps that feel as good to use as they look.'],
];

function ContactForm({ close }) {
  const [status, setStatus] = useState(''), [sending, setSending] = useState(false), [sent, setSent] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setStatus('');
    const route = import.meta.env.VITE_CONTACT_ACTION;
    if (!configured || !route || !/^\/[a-zA-Z0-9/_-]+$/.test(route)) {
      setStatus('This sample form is not connected yet. You can reach us using the email link below.');
      return;
    }
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSending(true);
    try { await cloudgate.gateway.post(route, values); setSent(true); }
    catch { setStatus('Your message could not be sent. Please try again or contact us by email.'); }
    finally { setSending(false); }
  }
  if (sent) return <div className="contact-success" role="status"><CheckCircle size={40} weight="light"/><h2 id="contact-title">Thank you for saying hello.</h2><p>Your message has been sent. We’ll be in touch soon.</p><Button onClick={close}>Back to the website</Button></div>;
  return <form className="contact-form" onSubmit={submit}>
    <h2 id="contact-title">Start a conversation</h2>
    <p className="dialog-description">Tell us a bit about your project and we’ll get back to you soon.</p>
    <div className="form-row"><label>Your name<Input name="name" autoComplete="name" placeholder="Enter your name" required maxLength={120}/></label><label>Email address<Input name="email" type="email" autoComplete="email" placeholder="Enter your email" required maxLength={254}/></label></div>
    <label>How can we help?<textarea className="ui-input" name="message" placeholder="Tell us about your project, goals or any questions." required rows={4} maxLength={4000}/></label>
    {status && <p className="form-status" role="status">{status} <a href="mailto:hello@example.com">hello@example.com</a></p>}
    <div className="dialog-actions"><Button variant="outline" onClick={close}>Cancel</Button><Button type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send enquiry'}</Button></div>
  </form>;
}

export function App() {
  const [menu, setMenu] = useState(false), [selected, setSelected] = useState(null), [contact, setContact] = useState(false);
  const menuToggle = useRef(null);
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape' && menu) { setMenu(false); menuToggle.current?.focus(); } };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [menu]);
  if (/^\/backoffice\/?$/.test(location.pathname)) return <CloudgateOwnerAccess/>;
  const openContact = () => { if (menu) menuToggle.current?.focus(); setMenu(false); setContact(true); };
  return <div className="studio-site">
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header site-container" id="home">
      <a className="brand" href="#home" aria-label="Forma home">forma</a>
      <button ref={menuToggle} className="menu-toggle icon-button" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="site-navigation" onClick={() => setMenu(!menu)}>{menu ? <X size={22}/> : <List size={22}/>}</button>
      <nav id="site-navigation" data-open={menu} aria-label="Main navigation">
        {[['work','Work'],['services','Services'],['about','About']].map(([id,label]) => <a key={id} href={'#' + id} onClick={() => setMenu(false)}>{label}</a>)}
        <Button onClick={openContact}>Let’s talk</Button>
      </nav>
    </header>
    <main id="main" tabIndex={-1}>
      <Page transitionKey="website">
        <section className="hero site-container" aria-labelledby="hero-title">
          <div className="hero-copy"><p className="eyebrow">Independent digital studio</p><h1 id="hero-title">Good ideas.<br/>Beautifully built.</h1><p className="hero-description">Thoughtful websites and digital experiences<br className="desktop-break"/> for ambitious brands.</p><div className="hero-actions"><a className="ui-button" href="#work">Explore our work</a><a className="quiet-link" href="#about">Meet the studio</a></div></div>
          <button className="hero-project" onClick={() => setSelected(projects[0])} aria-label="Read about Rivermere House"><img src="/images/clarity-interior.webp" alt="An oak table and ceramic vase beside a sunlit studio window" width="1510" height="1041" fetchpriority="high"/><span className="hero-caption"><strong>Rivermere House</strong><span>Brand and website</span><ArrowUpRight size={21}/></span></button>
        </section>
        <div className="client-strip site-container" aria-label="Selected clients">{['Aster','Brightwell','Northlake','Canopy','Field & Co.'].map(name => <span key={name}>{name}</span>)}</div>
        <section className="work-section site-container" id="work"><div className="section-heading"><h2>Selected work</h2><a className="quiet-link" href="#projects">View all work <ArrowRight size={18}/></a></div><div className="work-grid" id="projects">{projects.map((item,index) => <Reveal as="article" key={item.id} delay={index * .06}><button className="project-art" onClick={() => setSelected(item)} aria-label={'Read about ' + item.name}><img src={'/images/' + item.image + '.webp'} alt={item.alt} width="1586" height="992" loading="lazy"/><span className="project-open"><ArrowUpRight size={22}/></span></button><div className="project-caption"><div><h3>{item.name}</h3><p>{item.category}</p></div><span className="project-index">0{index + 1}</span></div></Reveal>)}</div></section>
        <section className="services-section" id="services"><div className="site-container"><Reveal className="section-intro"><p className="eyebrow">What we do</p><h2>Clear thinking.<br/>Careful execution.</h2><p>From the first conversation to the finishing touches,<br className="desktop-break"/> we make every part work together.</p></Reveal><div className="services-grid">{services.map(([title,copy],index) => <Reveal as="article" key={title} delay={index * .06}><span className="service-index">0{index + 1}</span><h3>{title}</h3><p>{copy}</p></Reveal>)}</div></div></section>
        <Reveal as="section" className="about-section site-container" id="about"><div><p className="eyebrow">Meet the studio</p><h2>A small team.<br/>A shared point of view.</h2></div><div className="about-copy"><p>We’re an independent studio for people with ideas worth bringing to life. Curious minds, clear thinking and a shared belief that the details make the difference.</p><p>We work closely with you to create something considered, useful and unmistakably yours.</p><button className="quiet-link" onClick={openContact}>Get to know us <ArrowRight size={18}/></button></div></Reveal>
        <Reveal as="section" className="contact-section site-container" id="contact"><div><p className="eyebrow">Something in mind?</p><h2>Let’s make it happen.</h2><p>A new idea, a fresh perspective, or simply a hello.</p></div><Button onClick={openContact}>Start a conversation <ArrowUpRight size={18}/></Button></Reveal>
      </Page>
    </main>
    <footer className="site-footer site-container">
      <div><a className="brand" href="#home">forma</a><p>Good ideas deserve good design.</p></div>
      <div className="footer-links">
        <a href="mailto:hello@example.com">hello@example.com</a>
        {inboxEnabled && <WebsiteInbox/>}
        <CloudgateAccess/>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Forma studio</span><span>Sample studio & projects</span><a href="#home">Back to top <ArrowUpRight size={14}/></a></div>
    </footer>
    <CloudgateOwnerBar/>
    <Modal open={contact} onClose={() => setContact(false)} titleId="contact-title" className="contact-dialog">{close => contact && <ContactForm close={close}/>}</Modal>
    <Modal open={!!selected} onClose={() => setSelected(null)} titleId="project-title" className="project-dialog">{close => selected && <><img className="project-dialog-image" src={'/images/' + selected.image + '.webp'} alt={selected.alt}/><div className="project-body"><p className="eyebrow">{selected.category}</p><h2 id="project-title">{selected.name}</h2><p className="project-lead">{selected.intro}</p><p className="project-detail">{selected.story}</p><div className="project-services">{selected.services.map(service => <span key={service}>{service}</span>)}</div><p className="sample-note">A sample project from the Forma collection.</p><Button variant="outline" onClick={close}>Back to selected work <ArrowRight size={18}/></Button></div></>}</Modal>
  </div>;
}
