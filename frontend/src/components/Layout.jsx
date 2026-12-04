
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';

const icons = {
  grid: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></>,
  up: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>,
  down: <><polyline points="23 18 13.5 8.5 8.5 13.5 1 6" /><polyline points="17 18 23 18 23 12" /></>,
  tag: <><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></>,
  pie: <><path d="M21.21 15.89A10 10 0 1 1 8 2.83" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></>,
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  bars: <><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></>,
  sliders: <><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></>,
  menu: <><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" /></>,
  close: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
  user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
};

const links = [
  ['/dashboard', 'Dashboard', 'grid'],
  ['/income', 'Income', 'up'],
  ['/expenses', 'Expenses', 'down'],
  ['/accounts', 'Accounts', 'pie'],
  ['/categories', 'Categories', 'tag'],
  ['/budgets', 'Budgets', 'pie'],
  ['/savings', 'Savings Goals', 'target'],
  ['/reports', 'Reports', 'bars'],
  ['/settings', 'Settings', 'sliders'],
];

function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {icons[name]}
    </svg>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const [showLogout, setShowLogout] = useState(false);

  const navigate = useNavigate();

  const [name, setName] = useState(
    () => JSON.parse(localStorage.getItem('user') || '{}').full_name || 'there'
  );

  useEffect(() => {
    document.documentElement.dataset.theme =
      localStorage.getItem('theme') || 'light';
  }, []);

  useEffect(() => {
    const updateName = () => {
      setName(
        JSON.parse(localStorage.getItem('user') || '{}').full_name || 'there'
      );
    };

    window.addEventListener('profile-updated', updateName);

    return () => {
      window.removeEventListener('profile-updated', updateName);
    };
  }, []);

  useEffect(() => {
    if (!showLogout) return;

    const handleEscape = (e) => {
      if (e.key === 'Escape') setShowLogout(false);
    };

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showLogout]);

  useEffect(() => {
    document.body.style.overflow = showLogout ? 'hidden' : '';

    return () => {
      document.body.style.overflow = '';
    };
  }, [showLogout]);

  const dateText = new Date().toLocaleDateString('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setShowLogout(false);
    navigate('/login', { replace: true });
  }

  function switchAccount() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');

    setShowLogout(false);
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-gray-50 md:flex">

      {/* MOBILE OVERLAY */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/30 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* ==================================
          COMPACT SIDEBAR
      ================================== */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 flex h-screen w-[76px] shrink-0 flex-col items-center border-r border-gray-200 bg-white py-5 transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >

        {/* BRAND */}
        <NavLink
          to="/dashboard"
          onClick={() => setOpen(false)}
          title="Centsei Home"
          className="mb-9 grid h-11 w-11 place-items-center rounded-2xl bg-emerald-600 text-xl font-bold text-white shadow-sm hover:bg-emerald-700"
        >
          C
        </NavLink>

        {/* NAVIGATION */}
        <nav className="flex flex-1 flex-col items-center gap-2">

          {links.map(([to, label, icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dashboard'}
              onClick={() => setOpen(false)}
              title={label}
              aria-label={label}
              className={({ isActive }) =>
                `group relative grid h-11 w-11 place-items-center rounded-xl transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-gray-500 hover:bg-emerald-50 hover:text-emerald-700'
                }`
              }
            >
              <Icon name={icon} size={20} />

              {/* HOVER LABEL */}
              <span className="pointer-events-none absolute left-14 z-50 hidden whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-xs font-medium text-white shadow-lg group-hover:block">
                {label}
              </span>
            </NavLink>
          ))}

        </nav>

        {/* USER PROFILE */}
        <div className="flex flex-col items-center gap-3">

          <div
            title={name}
            className="grid h-10 w-10 place-items-center rounded-full border border-emerald-200 bg-emerald-100 font-semibold text-emerald-700"
          >
            {name.charAt(0).toUpperCase()}
          </div>

          <button
            onClick={() => setShowLogout(true)}
            title="Log out / Switch account"
            aria-label="Log out or switch account"
            className="grid h-10 w-10 place-items-center rounded-xl text-gray-500 transition hover:bg-red-50 hover:text-red-600"
          >
            <Icon name="logout" size={20} />
          </button>

        </div>
      </aside>

      {/* ==================================
          MAIN APPLICATION AREA
      ================================== */}
      <div className="min-w-0 flex-1">

        {/* TOP HEADER */}
        <header className="sticky top-0 z-20 flex min-h-[76px] items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-3 md:px-8">

          <div className="flex min-w-0 items-center gap-3">

            <button
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-100 md:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
            >
              <Icon name="menu" />
            </button>

            <div className="min-w-0">
              <p className="text-xs text-gray-500">
                Welcome back,
              </p>

              <p className="truncate text-base font-semibold text-gray-900 md:text-lg">
                {name}
              </p>
            </div>

          </div>

          <div className="flex items-center gap-3">

            <div className="hidden text-right sm:block">
              <p className="text-xs text-gray-400">
                Today
              </p>

              <p className="text-sm font-medium text-gray-600">
                {dateText}
              </p>
            </div>

            <NavLink
              to="/settings"
              title="Settings"
              className="grid h-10 w-10 place-items-center rounded-full border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
            >
              <Icon name="sliders" size={18} />
            </NavLink>

            <button
              onClick={() => setShowLogout(true)}
              title="Account options"
              className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 font-semibold text-emerald-700 hover:bg-emerald-200"
            >
              {name.charAt(0).toUpperCase()}
            </button>

          </div>
        </header>

        {/* PAGE CONTENT */}
        <main className="mx-auto w-full max-w-[1600px] p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>

      </div>

      {/* ==================================
          LOGOUT / SWITCH ACCOUNT MODAL
      ================================== */}
      {showLogout && (
        <div
          className="fixed inset-0 z-[100] flex min-h-screen items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
          onClick={() => setShowLogout(false)}
        >

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
            className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="flex flex-col items-center text-center">

              <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                <Icon name="user" size={25} />
              </div>

              <h2
                id="logout-title"
                className="text-xl font-semibold text-gray-900"
              >
                Leaving Centsei?
              </h2>

              <p className="mt-2 text-sm leading-relaxed text-gray-500">
                Are you sure you want to leave your current account?
                Choose whether to log out or switch to another account.
              </p>

              <button
                onClick={logout}
                className="mt-6 w-full rounded-xl bg-emerald-600 px-4 py-3 font-medium text-white transition hover:bg-emerald-700"
              >
                Log out
              </button>

              <button
                onClick={switchAccount}
                className="mt-3 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 font-medium text-gray-700 transition hover:bg-gray-50"
              >
                Switch Account
              </button>

              <button
                onClick={() => setShowLogout(false)}
                className="mt-4 text-sm font-medium text-gray-500 hover:text-gray-900"
              >
                Cancel
              </button>

            </div>
          </div>
        </div>
      )}

    </div>
  );
}
