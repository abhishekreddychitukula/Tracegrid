import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Compass,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Radar,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ServiceNotice } from './States';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/ai-search', label: 'AI Search', icon: Sparkles },
  { to: '/report', label: 'Report', icon: FilePlus2 },
  { to: '/map', label: 'Map', icon: MapPin },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/my-reports', label: 'My Reports', icon: FolderKanban },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, profile, logout, firebaseReady } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F7F5]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#111315] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-[#E6E5E0] bg-[#F7F7F5]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2.5 text-[#111315] hover:opacity-90"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111315] text-teal-400 shadow-sm">
                <Radar className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <span className="block font-display text-base font-extrabold tracking-tight text-[#111315]">
                  TRACEGRID
                </span>
                <span className="hidden font-mono text-[10px] font-medium uppercase tracking-wider text-[#525866] sm:block">
                  Recovery Intelligence
                </span>
              </div>
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-[#111315] text-white'
                        : 'text-[#525866] hover:bg-[#EAE8E1] hover:text-[#111315]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="hidden items-center gap-3 sm:flex">
                <span className="text-xs font-medium text-slate-600">
                  {profile?.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </div>
            ) : (
              <Link to="/auth" className="btn-primary hidden px-3.5 py-2 text-xs sm:inline-flex">
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign in
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label="Toggle navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[#E6E5E0] bg-white px-4 py-3 lg:hidden"
          >
            <div className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                      isActive
                        ? 'bg-[#111315] text-white'
                        : 'text-[#525866] hover:bg-[#F7F7F5]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </NavLink>
              ))}
            </div>
            <div className="mt-3 border-t border-[#E6E5E0] pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    handleLogout();
                  }}
                  className="btn-secondary w-full text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out ({profile?.displayName || user.email})
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full text-xs"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign in / Register
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {!firebaseReady && (
          <div className="mb-6">
            <ServiceNotice
              kind="warning"
              title="Firebase client environment variables not configured"
              message="Add VITE_FIREBASE_* keys to .env (and GEMINI_API_KEY to functions/.env) to connect live Authentication, Firestore, Storage, FCM, and Gemini API. See .env.example and README.md."
            />
          </div>
        )}
        {children}
      </main>

      <footer className="border-t border-[#E6E5E0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[#525866] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            TRACEGRID — Unified community recovery network for belongings, vehicles, and pets.
          </p>
          <p>
            Safety reminder: Sightings are observations only, never proof of theft or ownership. Do not confront suspects directly.
          </p>
        </div>
      </footer>
    </div>
  );
}
