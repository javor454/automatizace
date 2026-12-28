import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import './styles.css';
import { StoreProvider, useStore } from './lib/store';
import { Shell } from './components/Shell';
import { Zofre } from './components/Zofre';
import { MapPage, WelcomePage } from './pages/Home';
import { LessonPage, PhasePage } from './pages/Learn';
import { MissionPage } from './pages/MissionPage';
import { BugdexPage, GlossaryPage, ProfilePage, ZadaniPage } from './pages/Collection';
import { CertificatePage, JirkaPage } from './pages/Admin';

function Gate({ children }: { children: ReactNode }) {
  const { state } = useStore();
  const location = useLocation();
  if (!state) return <div className="center-msg"><Zofre mood="premysli" size={120} /><p>Načítám…</p></div>;
  if (!state.welcomed && location.pathname !== '/vitej' && location.pathname !== '/jirka') return <Navigate to="/vitej" replace />;
  return <>{children}</>;
}

function App() {
  return (
    <Gate>
      <Routes>
        <Route path="/vitej" element={<WelcomePage />} />
        <Route element={<Shell />}>
          <Route index element={<MapPage />} />
          <Route path="/faze/:id" element={<PhasePage />} />
          <Route path="/lekce/:id" element={<LessonPage />} />
          <Route path="/mise/:id" element={<MissionPage />} />
          <Route path="/bugdex" element={<BugdexPage />} />
          <Route path="/zadani" element={<ZadaniPage />} />
          <Route path="/slovnicek" element={<GlossaryPage />} />
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/certifikat" element={<CertificatePage />} />
          <Route path="/jirka" element={<JirkaPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Gate>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <App />
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>,
);
