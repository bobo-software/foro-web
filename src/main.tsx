import { StrictMode } from 'react';
import * as Sentry from '@sentry/react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import './index.css';
import App from './App';
import { AppThemeProvider } from './components/providers/AppThemeProvider';
import { SkipLink } from './components/SkipLink';
import { initAnalytics } from './utils/analytics';
import { initAds } from './utils/ads';

initAnalytics();
initAds();

const owleeDsn = String(import.meta.env.VITE_OWLEE_DSN || '').trim();
if (owleeDsn) {
  Sentry.init({
    dsn: owleeDsn,
    environment: String(import.meta.env.VITE_OWLEE_ENVIRONMENT || 'production'),
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppThemeProvider>
      <BrowserRouter>
        <SkipLink />
        <App />
        <Toaster position="top-center" />
      </BrowserRouter>
    </AppThemeProvider>
  </StrictMode>,
);
