import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { CloudgateBackoffice } from '@cloudgatedevs/cloudgate-client-react/react';
import { cloudgate } from './services/cloudgate';
import { ExamplePage } from './pages/ExamplePage';
import { Home } from './pages/Home';
import metadata from '../template.json';
import { features } from './features';

const navigation = [
  { to: '/example', label: 'Example page', icon: FileText, group: 'Workspace' },
];

// Add your application's routes and navigation here. Shared features update through npm.
export function App() {
  useEffect(() => {
    const keepNavigationOpen = event => {
      const input = event.target;
      if (event.key === 'Escape' && input instanceof HTMLInputElement && input.value &&
        input.matches('.app-drawer[data-state="open"] .nav-search input[type="search"]')) {
        event.preventDefault();
      }
    };

    // Radix handles Escape on document capture before the SDK input can clear its search.
    window.addEventListener('keydown', keepNavigationOpen, true);
    return () => window.removeEventListener('keydown', keepNavigationOpen, true);
  }, []);

  return <BrowserRouter>
    <CloudgateBackoffice client={cloudgate} metadata={metadata} features={features} navigation={navigation} fallback="/example" basePath="/backoffice" publicHome={<Home />}>
      <Route path="/" element={<Navigate to="example" replace />} />
      <Route path="/example" element={<ExamplePage />} />
    </CloudgateBackoffice>
  </BrowserRouter>;
}
