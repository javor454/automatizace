import { StrictMode, useEffect, useRef, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router';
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

// Logs every page change to the console (diagnostics) and guards lessons and missions against
// a browser Back that the student did not trigger by clicking inside Akademie.
let lastInteraction = 0;
if (typeof window !== 'undefined') {
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { lastInteraction = Date.now(); }, true);
}

function NavigationGuard() {
  const location = useLocation();
  const type = useNavigationType();
  const navigate = useNavigate();
  const prev = useRef(location.pathname);
  useEffect(() => {
    const from = prev.current;
    const to = location.pathname;
    if (from === to) return;
    const sinceInteraction = Date.now() - lastInteraction;
    const cause = type === 'POP' ? (sinceInteraction < 1500 ? 'Zpět/Vpřed po interakci' : 'Zpět/Vpřed bez interakce v Akademii') : 'klik v aplikaci';
    console.info(`[Akademie] ${new Date().toLocaleTimeString('cs-CZ')} navigace ${from} → ${to} (${type}, ${cause}, ${Math.round(sinceInteraction / 1000)} s od poslední interakce)`);
    const leavingWork = /^\/(lekce|mise)\//.test(from);
    if (type === 'POP' && leavingWork && sinceInteraction >= 1500 && !window.confirm('Prohlížeč chce přejít zpět. Opravdu chceš odejít z téhle stránky?')) {
      navigate(from, { replace: true });
      return;
    }
    prev.current = to;
  }, [location.pathname, type, navigate]);
  return null;
}

function App() {
  return (
    <Gate>
      <NavigationGuard />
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
