import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { AdminAuthProvider } from './context/AdminAuthContext.jsx';
import { BookmarksProvider } from './context/BookmarksContext.jsx';
import { CompareProvider } from './context/CompareContext.jsx';
import { ProfileProvider } from './context/ProfileContext.jsx';
import './styles/style.css';
import './styles/auth.css';
import './styles/finder.css';
import './styles/recommendations.css';
import './styles/scheme-details.css';
import './styles/pages.css';
import './styles/admin.css';
import './styles/responsive.css';

document.body.classList.add('page-ready');
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider><AuthProvider><AdminAuthProvider><BookmarksProvider><CompareProvider><ProfileProvider>
        <App />
      </ProfileProvider></CompareProvider></BookmarksProvider></AdminAuthProvider></AuthProvider></ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
