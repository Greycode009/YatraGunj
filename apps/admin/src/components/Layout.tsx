/**
 * Sidebar (desktop) / top menu (phone) around every logged-in page.
 * <Outlet /> = the current page.
 */
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { setLanguage } from '@/lib/i18n';

export function Layout() {
  const { t, i18n } = useTranslation();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  // Open SOS alerts are checked on every page, every 10 s, so nobody misses one.
  const openSos = useQuery({ queryKey: ['admin', 'sos', 'OPEN'], queryFn: () => api.admin.sosAlerts('OPEN'), refetchInterval: 10_000 });
  const sosCount = openSos.data?.length ?? 0;
  // Open support tickets: a count on the menu item, checked every 30 s.
  const openTickets = useQuery({ queryKey: ['admin', 'complaints', 'OPEN'], queryFn: () => api.admin.complaints('OPEN'), refetchInterval: 30_000 });
  const ticketCount = openTickets.data?.length ?? 0;
  useEffect(() => {
    document.title = sosCount > 0 ? `(${sosCount}) 🚨 ${t('adminApp.title')}` : t('adminApp.title');
  }, [sosCount, t]);

  const links = [
    { to: '/', label: t('adminApp.nav.dashboard'), icon: '📊', end: true },
    { to: '/sos', label: sosCount > 0 ? `${t('adminApp.nav.sos')} (${sosCount})` : t('adminApp.nav.sos'), icon: '🚨', end: false },
    { to: '/rides', label: t('adminApp.nav.rides'), icon: '🛺', end: false },
    { to: '/people', label: t('adminApp.nav.people'), icon: '👥', end: false },
    { to: '/drivers', label: t('adminApp.nav.drivers'), icon: '🧑‍✈️', end: false },
    { to: '/fares', label: t('adminApp.nav.fares'), icon: '💰', end: false },
    { to: '/insights', label: t('adminApp.nav.insights'), icon: '📈', end: false },
    { to: '/map', label: t('adminApp.nav.liveMap'), icon: '🗺️', end: false },
    { to: '/support', label: ticketCount > 0 ? `${t('adminApp.nav.support')} (${ticketCount})` : t('adminApp.nav.support'), icon: '🎧', end: false },
  ];

  async function logout() {
    await signOut();
    navigate('/login');
  }

  const languageSwitch = (
    <div className="flex overflow-hidden rounded-lg border border-slate-300 text-sm">
      {(['en', 'ne'] as const).map((lng) => (
        <button
          key={lng}
          onClick={() => setLanguage(lng)}
          className={`px-3 py-1.5 ${i18n.language === lng ? 'bg-brand text-white' : 'bg-white text-slate-700 hover:bg-slate-50'}`}
        >
          {lng === 'en' ? 'EN' : 'नेपाली'}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col bg-brand-dark text-white md:flex">
        <div className="flex items-center gap-3 px-5 py-5 text-xl font-extrabold">
          <img src="/logo.svg" alt="" className="h-9 w-9 rounded-lg" />
          {t('adminApp.title')}
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold ${isActive ? 'bg-white/20' : 'hover:bg-white/10'}`
              }
            >
              <span>{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-white/20 p-4 text-sm">
          <div className="font-semibold">{user?.name ?? 'Admin'}</div>
          <div className="text-white/70">{user?.phone}</div>
          <button className="mt-3 text-white/80 underline hover:text-white" onClick={() => void logout()}>
            {t('adminApp.nav.logout')}
          </button>
        </div>
      </aside>

      {/* Phone top bar */}
      <header className="bg-brand-dark text-white md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <span className="flex items-center gap-2 font-extrabold">
            <img src="/logo.svg" alt="" className="h-7 w-7 rounded-md" />
            {t('adminApp.title')}
          </span>
          <button className="text-sm underline" onClick={() => void logout()}>
            {t('adminApp.nav.logout')}
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'bg-white/20' : 'hover:bg-white/10'}`
              }
            >
              {link.icon} {link.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex justify-end border-b border-slate-200 bg-white px-4 py-2 md:px-6 md:py-3">{languageSwitch}</div>
        <main className="flex-1 p-4 md:p-6">
          {sosCount > 0 && (
            <Link
              to="/sos?status=OPEN"
              className="mb-4 flex animate-pulse items-center gap-3 rounded-xl bg-red-600 px-4 py-3 font-bold text-white shadow-lg hover:bg-red-700"
            >
              🚨 {t('adminApp.sos.banner', { count: sosCount })} →
            </Link>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
