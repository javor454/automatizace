import { NavLink, Outlet, useNavigate } from 'react-router';
import { api } from '../api';
import { useAuth } from '../context';
import { BRANCH_LABELS, ROLE_LABELS } from '../../../shared/format';

export function Logo() {
  return (
    <span className="logo">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#c9a227" />
        <g fill="#0b2545">
          <ellipse cx="16" cy="20" rx="6" ry="5" />
          <circle cx="9" cy="13" r="2.4" />
          <circle cx="13.5" cy="9" r="2.4" />
          <circle cx="18.5" cy="9" r="2.4" />
          <circle cx="23" cy="13" r="2.4" />
        </g>
      </svg>
      Barkleys
    </span>
  );
}

export function Layout() {
  const { me, setMe, can } = useAuth();
  const navigate = useNavigate();
  if (!me) return null;
  const { user } = me;

  const items = [
    { to: '/prehled', label: 'Přehled', show: true },
    { to: '/klienti', label: 'Klienti', show: can('clients.read') },
    { to: '/objednavky', label: 'Objednávky', show: can('orders.read') },
    // The menu follows the role; page access follows permissions (keeps B14 "hidden but reachable").
    { to: '/schvalovani', label: 'Ke schválení', show: user.role === 'manager' },
    { to: '/uzivatele', label: 'Uživatelé', show: can('users.manage') },
  ];

  const logout = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setMe(null);
    navigate('/prihlaseni');
  };

  return (
    <div className="layout">
      <header className="header">
        <NavLink to="/prehled" className="header-logo" aria-label="Barkleys – přehled"><Logo /></NavLink>
        <div className="header-user">
          <span className="greeting">Dobrý den, {user.firstName}</span>
          <span className="role">
            {ROLE_LABELS[user.role]}
            {user.branch ? ` · ${BRANCH_LABELS[user.branch]}` : ''}
          </span>
          <button className="btn btn-ghost" onClick={logout}>Odhlásit se</button>
        </div>
      </header>
      <nav className="sidebar" aria-label="Hlavní menu">
        <ul>
          {items.filter((i) => i.show).map((i) => (
            <li key={i.to}><NavLink to={i.to}>{i.label}</NavLink></li>
          ))}
        </ul>
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
