/**
 * Sidebar (desktop) / top menu (phone) around every logged-in page.
 * <Outlet /> = the current page.
 */
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { setLanguage } from '@/lib/i18n';
import { Icon, type IconName } from './icons';
import { useEscape } from './ui';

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
    document.title = sosCount > 0 ? `(${sosCount}) SOS · ${t('adminApp.title')}` : t('adminApp.title');
  }, [sosCount, t]);

  const links: Array<{ to: string; label: string; icon: IconName; end: boolean; count?: number; urgent?: boolean }> = [
    { to: '/', label: t('adminApp.nav.dashboard'), icon: 'dashboard', end: true },
    { to: '/sos', label: t('adminApp.nav.sos'), icon: 'alert', end: false, count: sosCount, urgent: true },
    { to: '/rides', label: t('adminApp.nav.rides'), icon: 'route', end: false },
    { to: '/people', label: t('adminApp.nav.people'), icon: 'people', end: false },
    { to: '/drivers', label: t('adminApp.nav.drivers'), icon: 'rider', end: false },
    { to: '/fares', label: t('adminApp.nav.fares'), icon: 'fare', end: false },
    { to: '/insights', label: t('adminApp.nav.insights'), icon: 'insights', end: false },
    { to: '/map', label: t('adminApp.nav.liveMap'), icon: 'map', end: false },
    { to: '/support', label: t('adminApp.nav.support'), icon: 'support', end: false, count: ticketCount },
  ];

  // Phone: the four most used pages sit in the bottom bar, the rest under "More".
  const PHONE_TABS = ['/', '/sos', '/rides', '/drivers'];
  const phoneTabs = links.filter((l) => PHONE_TABS.includes(l.to));
  const moreLinks = links.filter((l) => !PHONE_TABS.includes(l.to));
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = moreLinks.some((l) => location.pathname.startsWith(l.to));
  useEffect(() => setMoreOpen(false), [location.pathname]);
  // While "More" is open the page behind stays put.
  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [moreOpen]);
  const closeMore = useCallback(() => setMoreOpen(false), []);
  useEscape(moreOpen, closeMore);

  async function logout() {
    await signOut();
    navigate('/login');
  }

  const languageSwitch = (
    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-sm">
      {(['en', 'ne'] as const).map((lng) => {
        const active = i18n.language === lng;
        return (
          <button
            key={lng}
            onClick={() => setLanguage(lng)}
            aria-pressed={active}
            className={`rounded-md px-2.5 py-1 font-medium ${active ? 'bg-white text-slate-900 shadow-[0_0_0_1px_var(--color-slate-200)]' : 'text-slate-500 hover:text-slate-900'}`}
          >
            {lng === 'en' ? 'EN' : 'नेपाली'}
          </button>
        );
      })}
    </div>
  );

  const count = (link: (typeof links)[number]) =>
    link.count ? (
      <span className={`ml-auto text-xs font-medium ${link.urgent ? 'rounded-md bg-red-700 px-1.5 py-0.5 text-white' : 'text-slate-500'}`}>{link.count}</span>
    ) : null;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-3 px-5 pb-6 pt-5">
          <img src="/logo.svg" alt="" className="h-8 w-8 rounded-lg" />
          <span className="text-base font-semibold text-slate-900">{t('adminApp.title')}</span>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${
                  isActive ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon name={link.icon} className={isActive ? 'text-brand' : 'text-slate-500'} />
                  {link.label}
                  {count(link)}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-3 border-t border-slate-200 p-4">
          {languageSwitch}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-900">{user?.name ?? 'Admin'}</div>
              <div className="text-xs text-slate-500">{user?.phone}</div>
            </div>
            <button
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              onClick={() => void logout()}
              title={t('adminApp.nav.logout')}
              aria-label={t('adminApp.nav.logout')}
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      {/* Phone: a slim top bar; the menu lives in the bottom bar (thumb reach). */}
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <span className="flex items-center gap-2 text-base font-semibold">
          <img src="/logo.svg" alt="" className="h-7 w-7 rounded-md" />
          {t('adminApp.title')}
        </span>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label={t('adminApp.nav.menu')}
      >
        {phoneTabs.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) => `relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${isActive ? 'font-medium text-slate-900' : 'text-slate-500'}`}
          >
            {({ isActive }) => (
              <>
                <Icon name={link.icon} size={22} className={isActive ? 'text-brand' : ''} />
                {link.label}
                {link.count ? (
                  <span className={`absolute right-[calc(50%-22px)] top-2 min-w-4 rounded-full px-1 text-[10px] leading-4 text-white ${link.urgent ? 'bg-red-700' : 'bg-slate-700'}`}>
                    {link.count}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        ))}
        <button
          onClick={() => setMoreOpen((open) => !open)}
          className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${moreOpen || moreActive ? 'font-medium text-slate-900' : 'text-slate-500'}`}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-controls="more-menu"
        >
          <Icon name={moreOpen ? 'close' : 'more'} size={22} className={!moreOpen && moreActive ? 'text-brand' : ''} />
          {moreOpen ? t('common.close') : t('adminApp.nav.more')}
          {!moreOpen && ticketCount > 0 && <span className="absolute right-[calc(50%-18px)] top-2.5 h-2 w-2 rounded-full bg-slate-700" />}
        </button>
      </nav>

      {/* "More": the rest of the menu, language and log out, as a sheet that rises above the
          bottom bar. The bar stays on top so the same button (now "Close") shuts it. */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/40 md:hidden" onClick={closeMore}>
          <div
            id="more-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t('adminApp.nav.more')}
            className="absolute inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] max-h-[calc(100dvh-8rem)] overflow-y-auto rounded-t-2xl border-b border-slate-200 bg-white px-4 pb-4 pt-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col">
              {moreLinks.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) => `flex h-12 items-center gap-3 rounded-lg px-3 text-base ${isActive ? 'bg-slate-100 font-medium text-slate-900' : 'text-slate-700'}`}
                >
                  {({ isActive }) => (
                    <>
                      <Icon name={link.icon} size={20} className={isActive ? 'text-brand' : 'text-slate-500'} />
                      {link.label}
                      {count(link)}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
              {languageSwitch}
              <button className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100" onClick={() => void logout()}>
                <Icon name="logout" size={18} />
                {t('adminApp.nav.logout')}
              </button>
            </div>
            <div className="mt-2 px-3 text-xs text-slate-500">
              {user?.name ?? 'Admin'} · {user?.phone}
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto flex w-full min-w-0 max-w-[1440px] flex-1 flex-col p-4 pb-24 md:p-8">
        {sosCount > 0 && (
          <Link
            to="/sos?status=OPEN"
            className="mb-6 flex items-center gap-3 rounded-xl bg-red-700 px-4 py-3 text-sm font-medium text-white hover:bg-red-800"
          >
            <span className="live-dot text-white" />
            {t('adminApp.sos.banner', { count: sosCount })}
            <Icon name="chevronRight" className="ml-auto" />
          </Link>
        )}
        <Outlet />
      </main>
    </div>
  );
}
