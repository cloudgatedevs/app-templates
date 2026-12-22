import { useEffect, useState } from 'react';
import { ArrowLeft, Mountains, SunHorizon, User } from '@phosphor-icons/react';
import { CloudgateOwnerAccess, CloudgateOwnerBar, useCloudgateApp } from '@cloudgatedevs/cloudgate-app/react';
import { configured, webPush } from './services/cloudgate';
import { CustomerInbox } from './CustomerInbox';
import { InstallApp } from './InstallApp';
import { CloudgateAccess } from './components/CloudgateAccess';
import { note } from './note';

function ReadingPage() {
  return <article className="note">
    <img className="cover" src={note.image} alt={note.imageAlt} width="720" height="640" />
    <div>
      <p className="activity"><SunHorizon size={25} aria-hidden="true" />{note.activity}</p>
      <h1>{note.title}</h1>
      {note.paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
    </div>
  </article>;
}

function Account({ app }) {
  const [error, setError] = useState('');
  async function authenticate() {
    setError('');
    try {
      if (app.profile) await app.signOut();
      else await app.signIn();
    } catch { setError('Could not update your session. Please try again.'); }
  }
  return <>
    <h1 className="title">Profile</h1>
    <section className="panel">
      {app.loading ? <p role="status">Checking your session…</p> : app.profile ? <>
        <h2>{app.profile.name} {app.profile.surname}</h2>
        <p>{app.profile.email}</p>
        <button className="action" onClick={authenticate}>Sign out</button>
      </> : configured ? <>
        <p>Sign in to check your inbox and manage browser alerts.</p>
        <button className="action" onClick={authenticate}>Sign in</button>
      </> : <p>Connect this app to Cloudgate to enable sign-in, your inbox and browser alerts.</p>}
      {(error || app.error) && <p role="alert">{error || app.error.message}</p>}
    </section>
    {app.profile?.id && <CustomerInbox key={app.profile.id} userId={app.profile.id}/>}
  </>;
}

const showProfile = () => location.hash === '#account';

function useBrowserAlerts(app) {
  const userId = app.profile?.id;
  useEffect(() => {
    if (configured && !app.loading) return app.client.auth.startSessionMonitor();
  }, [app.client, app.loading]);
  useEffect(() => {
    if (!configured || app.loading || app.error) return;
    const renew = () => void webPush.check(userId, false);
    if (!showProfile() || !userId) renew();
    window.addEventListener('online', renew);
    const interval = setInterval(renew, 24 * 60 * 60 * 1000);
    return () => { window.removeEventListener('online', renew); clearInterval(interval); };
  }, [app.loading, app.error, userId]);
}

export function App() {
  const app = useCloudgateApp();
  const [profile, setProfile] = useState(showProfile);
  useBrowserAlerts(app);
  useEffect(() => {
    const update = () => {
      setProfile(showProfile());
      window.scrollTo(0, 0);
      document.getElementById('main')?.focus({ preventScroll: true });
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  if (/^\/backoffice\/?$/.test(location.pathname)) return <CloudgateOwnerAccess/>;
  return <div className="customer-app">
    <a href="#main" className="skip" onClick={event => { event.preventDefault(); document.getElementById('main').focus(); }}>Skip to content</a>
    <header>
      <a className="brand" href="#note"><Mountains size={34} weight="duotone" aria-hidden="true" />Field Notes</a>
      {profile
        ? <a className="nav-link" href="#note"><ArrowLeft size={18} aria-hidden="true" />Back to note</a>
        : <a className="nav-link" href="#account"><User size={18} aria-hidden="true" />Profile</a>}
    </header>
    <main id="main" tabIndex={-1} className={profile ? 'profile' : ''}>
      {profile ? <Account app={app}/> : <ReadingPage/>}
      <InstallApp visible={profile}/>
    </main>
    <footer><CloudgateAccess/></footer>
    <CloudgateOwnerBar/>
  </div>;
}
