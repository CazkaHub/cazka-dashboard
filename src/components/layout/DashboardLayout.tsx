import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  DollarSign,
  LogOut,
  Menu,
  Server,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import cazkaIcon from '@/assets/cazka-icon.png';
import cazkaWordmark from '@/assets/cazka-wordmark.png';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { formatHeaderClockWib } from '@/utils/format';

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

export interface BreadcrumbContextValue {
  setBreadcrumb: (segments: BreadcrumbSegment[] | null) => void;
}

const ROUTE_TITLES: Record<string, string> = {
  '/overview': 'Overview',
  '/stations': 'Stations',
  '/lockers': 'Lockers',
  '/transactions': 'Transactions',
  '/tariffs': 'Tariffs',
  '/users': 'Users',
  '/audit-logs': 'Audit Logs',
  '/settings': 'Settings',
};

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [now, setNow] = useState<Date>(() => new Date());
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [customBreadcrumb, setCustomBreadcrumb] = useState<BreadcrumbSegment[] | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setCustomBreadcrumb(null);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      showToast('success', 'Signed out successfully.');
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
      setLogoutModalOpen(false);
    }
  };

  const baseRoute = `/${location.pathname.split('/')[1] || 'overview'}`;
  const breadcrumbSegments: BreadcrumbSegment[] = customBreadcrumb ?? [
    { label: ROUTE_TITLES[baseRoute] || 'Dashboard' },
  ];

  const navItems = [
    { to: '/overview', label: 'Overview', icon: Activity },
    { to: '/stations', label: 'Stations', icon: Building2 },
    { to: '/lockers', label: 'Lockers', icon: Server },
    { to: '/transactions', label: 'Transactions', icon: ClipboardList },
    { to: '/tariffs', label: 'Tariffs', icon: DollarSign },
    ...(user?.role === 'OWNER'
      ? [
          { to: '/users', label: 'Users', icon: Users },
          { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
        ]
      : []),
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#16202C] text-[#EEEEEE] select-none">
      {/* Brand Wordmark */}
      <div className="px-8 pt-10 pb-6">
        <img
          src={cazkaWordmark}
          alt="CAZKA"
          className="mx-auto h-9 w-auto object-contain"
        />
      </div>
      <div className="mx-6 border-t border-[#EEEEEE]/40" />

      {/* Primary Navigation */}
      <nav className="mt-6 flex-1 space-y-2 px-5" aria-label="Main navigation">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              [
                'flex items-center gap-3.5 rounded-[10px] px-4 py-3 text-[14px] font-semibold tracking-[0.5px] transition-all duration-150',
                isActive
                  ? 'bg-[#1C314A] text-[#EEEEEE] shadow-xs'
                  : 'text-[#EEEEEE]/90 hover:bg-[#1C314A]/50 hover:text-white',
              ].join(' ')
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Bottom Controls (Settings only; Log Out is in header profile & bottom of Settings) */}
      <div className="px-5 pb-6 pt-4 border-t border-[#EEEEEE]/10">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            [
              'flex items-center gap-3.5 rounded-[10px] px-4 py-2.5 text-[14px] font-semibold tracking-[0.5px] transition-all duration-150',
              isActive
                ? 'bg-[#1C314A] text-[#EEEEEE] shadow-xs'
                : 'text-[#EEEEEE]/90 hover:bg-[#1C314A]/50 hover:text-white',
            ].join(' ')
          }
        >
          <Settings className="h-[18px] w-[18px] shrink-0" />
          <span>Settings</span>
        </NavLink>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#EEEEEE] text-[#16202C]">
      {/* Desktop Sidebar Wrapper with synced vertical-center edge handle */}
      <div
        className={[
          'relative hidden lg:block sticky top-0 h-screen shrink-0 z-40 transition-[width] duration-300 ease-in-out',
          sidebarHidden ? 'w-0' : 'w-[260px]',
        ].join(' ')}
      >
        <aside
          className={[
            'h-full w-full overflow-hidden rounded-r-[10px] shadow-[2px_0_12px_rgba(22,32,44,0.18)] transition-opacity duration-300 ease-in-out',
            sidebarHidden ? 'opacity-0 shadow-none' : 'opacity-100',
          ].join(' ')}
          aria-hidden={sidebarHidden}
        >
          <div className="h-full w-[260px]">{renderSidebarContent()}</div>
        </aside>

        <button
          type="button"
          onClick={() => setSidebarHidden((prev) => !prev)}
          className="absolute top-1/2 right-0 translate-x-full -translate-y-1/2 z-50 flex h-10 w-4 items-center justify-center rounded-r-lg bg-[#16202C] text-[#EEEEEE] shadow-[2px_0_8px_rgba(22,32,44,0.2)] transition-all duration-200 hover:w-5 hover:bg-[#FF6B00] cursor-pointer"
          aria-label={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
          title={sidebarHidden ? 'Show sidebar' : 'Hide sidebar'}
        >
          <ChevronLeft
            className={`h-3.5 w-3.5 transition-transform duration-300 ease-in-out ${
              sidebarHidden ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="cazka-backdrop-enter fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#16202C]/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[260px] max-w-[82vw] h-full shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-[#EEEEEE] hover:bg-white/10"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-[66px] items-center justify-between border-b border-[#16202C]/25 bg-[#EEEEEE]/95 px-5 backdrop-blur-xs lg:px-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-[#16202C] hover:bg-[#16202C]/10 transition-colors duration-200 lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 min-w-0 text-[18px] font-bold tracking-[0.6px] sm:text-[20px]"
            >
              {breadcrumbSegments.map((seg, idx) => {
                const isLast = idx === breadcrumbSegments.length - 1;
                return (
                  <React.Fragment key={`${seg.label}-${idx}`}>
                    {idx > 0 && (
                      <ChevronRight
                        className="h-5 w-5 shrink-0 text-[#16202C]"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                    )}
                    {seg.to && !isLast ? (
                      <Link
                        to={seg.to}
                        className="truncate text-[#FF6B00] transition-opacity duration-150 hover:opacity-75 hover:underline"
                      >
                        {seg.label}
                      </Link>
                    ) : (
                      <span
                        className={[
                          'truncate',
                          breadcrumbSegments.length > 1 ? 'text-[#16202C]' : 'text-[#FF6B00]',
                        ].join(' ')}
                      >
                        {seg.label}
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-4 sm:gap-6">
            <span className="hidden whitespace-nowrap font-medium tabular-nums text-[13px] tracking-[0.2px] text-[#747474] md:inline">
              {formatHeaderClockWib(now)}
            </span>

            {/* Profile Dropdown Trigger */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-[#16202C]/8 cursor-pointer"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEEEEE] p-1.5 shadow-[0_1px_4px_rgba(0,0,0,0.22)]">
                  <img
                    src={cazkaIcon}
                    alt="CAZKA"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-[14px] font-semibold tracking-[0.4px] text-[#16202C]">
                    {user?.fullName || user?.username || 'Admin'}
                  </p>
                  <p className="text-[10px] font-semibold tracking-[0.5px] text-[#747474]">
                    {user?.role || 'OPERATOR'}
                  </p>
                </div>
                <ChevronDown
                  className={`hidden h-4 w-4 text-[#747474] transition-transform duration-150 sm:block ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="cazka-dropdown-enter absolute right-0 mt-2 w-52 overflow-hidden rounded-[12px] border border-[#16202C]/12 bg-white py-1.5 shadow-[0_12px_32px_rgba(22,32,44,0.18)]"
                >
                  <div className="border-b border-[#16202C]/10 px-4 py-2.5">
                    <p className="truncate text-xs font-bold text-[#16202C]">
                      {user?.fullName || user?.username}
                    </p>
                    <p className="text-[11px] font-semibold text-[#747474]">{user?.role}</p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-[#16202C] transition-colors hover:bg-[#16202C]/8 cursor-pointer"
                  >
                    <Settings className="h-4 w-4 text-[#747474]" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setLogoutModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold text-[#FF170F] transition-colors hover:bg-[#FF170F]/10 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body with Smooth Route Transition */}
        <main className="flex-1 overflow-x-hidden px-5 py-7 lg:px-10">
          <div key={location.pathname} className="cazka-page-enter mx-auto max-w-[1160px]">
            <Outlet
              context={{ setBreadcrumb: setCustomBreadcrumb } satisfies BreadcrumbContextValue}
            />
          </div>
        </main>
      </div>

      {/* Logout Confirmation Modal */}
      <ConfirmModal
        open={logoutModalOpen}
        title="Log Out"
        description="Are you sure you want to sign out of CAZKA Dashboard?"
        confirmLabel="Log Out"
        danger
        loading={loggingOut}
        onConfirm={() => void handleConfirmLogout()}
        onCancel={() => setLogoutModalOpen(false)}
      />
    </div>
  );
};
