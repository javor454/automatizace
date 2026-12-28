import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import './styles.css';
import { AuthProvider, ToastProvider, useAuth } from './context';
import { Layout } from './components/Layout';
import { AccessDenied, NotFound, Spinner } from './components/ui';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { ClientsPage } from './pages/Clients';
import { ClientNewPage } from './pages/ClientNew';
import { ClientDetailPage } from './pages/ClientDetail';
import { OrdersPage } from './pages/Orders';
import { OrderWizardPage } from './pages/OrderWizard';
import { OrderDetailPage } from './pages/OrderDetail';
import { ApprovalsPage } from './pages/Approvals';
import { UsersPage, UserFormPage, PermissionMatrixPage } from './pages/Users';

function RequireAuth({ children }: { children: ReactNode }) {
  const { me, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="center"><Spinner /></div>;
  if (!me) return <Navigate to="/prihlaseni" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

function Guard({ permission, children }: { permission: string; children: ReactNode }) {
  const { can } = useAuth();
  return can(permission) ? <>{children}</> : <AccessDenied />;
}

function App() {
  return (
    <Routes>
      <Route path="/prihlaseni" element={<LoginPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Navigate to="/prehled" replace />} />
        <Route path="/prehled" element={<DashboardPage />} />
        <Route path="/klienti" element={<Guard permission="clients.read"><ClientsPage /></Guard>} />
        <Route path="/klienti/novy" element={<Guard permission="clients.write"><ClientNewPage /></Guard>} />
        <Route path="/klienti/:id" element={<Guard permission="clients.read"><ClientDetailPage /></Guard>} />
        <Route path="/objednavky" element={<Guard permission="orders.read"><OrdersPage /></Guard>} />
        <Route path="/objednavky/nova" element={<Guard permission="orders.write"><OrderWizardPage /></Guard>} />
        <Route path="/objednavky/:id" element={<Guard permission="orders.read"><OrderDetailPage /></Guard>} />
        <Route path="/schvalovani" element={<Guard permission="orders.approve"><ApprovalsPage /></Guard>} />
        <Route path="/uzivatele" element={<Guard permission="users.manage"><UsersPage /></Guard>} />
        <Route path="/uzivatele/novy" element={<Guard permission="users.manage"><UserFormPage /></Guard>} />
        <Route path="/uzivatele/opravneni" element={<Guard permission="users.manage"><PermissionMatrixPage /></Guard>} />
        <Route path="/uzivatele/:id" element={<Guard permission="users.manage"><UserFormPage /></Guard>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
