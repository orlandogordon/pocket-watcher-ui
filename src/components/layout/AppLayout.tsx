import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Inbox,
  PiggyBank,
  TrendingUp,
  CreditCard,
  CalendarRange,
  Upload,
  LineChart,
  BarChart3,
  Tag,
  Settings,
  Sun,
  Moon,
  Monitor,
  LogOut,
  Menu,
  MoreHorizontal,
} from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useAuth } from '@/hooks/useAuth';
import { useAccounts } from '@/hooks/useAccounts';
import { useAttentionCount } from '@/hooks/useDataHealth';
import { Button } from '@/components/ui/button';
import { DEMO_MODE } from '@/lib/demo';
import { DemoBanner } from '@/components/layout/DemoBanner';
import { PageFallback } from '@/components/layout/PageFallback';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { DevVariantToggle, useDevVariants } from '@/lib/devVariants';

const primaryNav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/inbox', label: 'Inbox', icon: Inbox, badge: 'attention' as const },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/investments', label: 'Investments', icon: TrendingUp },
  { to: '/debt', label: 'Debt', icon: CreditCard },
  { to: '/plans', label: 'Plans', icon: CalendarRange },
  { to: '/uploads', label: 'Uploads', icon: Upload },
  { to: '/net-worth', label: 'Net Worth', icon: LineChart },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
];

const utilityNav = [
  { to: '/tags', label: 'Tags', icon: Tag },
  { to: '/admin', label: 'Admin', icon: Settings, adminOnly: true },
];

function AttentionBadge({ className }: { className?: string }) {
  // Fixed-width slot so the badge appearing later does not reflow the row.
  // Backend /count is ~2s warm; render the slot empty until it lands.
  const { data } = useAttentionCount();
  const total = data?.total ?? null;
  return (
    <span className={cn('ml-auto inline-flex w-7 justify-end', className)}>
      {total !== null && total > 0 && (
        <span
          className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-amber-500/90 px-1.5 text-[10px] font-semibold text-white"
          title={`${total} item${total === 1 ? '' : 's'} need attention`}
        >
          {total > 999 ? '999+' : total}
        </span>
      )}
    </span>
  );
}

function NavItem({
  to,
  label,
  icon: Icon,
  end,
  badge,
  onNavigate,
}: {
  to: string;
  label: string;
  icon: React.ElementType;
  end?: boolean;
  badge?: 'attention';
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors md:min-h-0',
          isActive
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      {label}
      {badge === 'attention' && <AttentionBadge />}
    </NavLink>
  );
}

const themeOrder = ['system', 'light', 'dark'] as const;
const themeIcon = { system: Monitor, light: Sun, dark: Moon } as const;
const themeLabel = { system: 'System', light: 'Light', dark: 'Dark' } as const;

/** Nav lists, theme switch and account footer: the desktop sidebar and the mobile drawer. */
function SidebarBody({ onNavigate }: { onNavigate?: () => void }) {
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();

  function cycleTheme() {
    const idx = themeOrder.indexOf(theme);
    setTheme(themeOrder[(idx + 1) % themeOrder.length]);
  }

  const ThemeIcon = themeIcon[theme];

  return (
    <>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {primaryNav.map((item) => (
          <NavItem key={item.to} {...item} onNavigate={onNavigate} />
        ))}
      </nav>
      <div className="border-t p-3 flex flex-col gap-1">
        {utilityNav
          .filter((item) => !item.adminOnly || user?.is_admin)
          .map((item) => (
            <NavItem key={item.to} {...item} onNavigate={onNavigate} />
          ))}
        <div className="mt-1 flex items-center gap-2 px-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={cycleTheme}
            aria-label={`Theme: ${themeLabel[theme]}`}
          >
            <ThemeIcon className="h-4 w-4" />
          </Button>
          <span className="text-xs text-muted-foreground">{themeLabel[theme]}</span>
        </div>
        {user && (
          <div className="mt-2 flex items-center justify-between px-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.username}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
            {!DEMO_MODE && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={logout}
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/** Title of the current route for the mobile top bar. */
function usePageTitle() {
  const { pathname } = useLocation();
  const all = [...primaryNav, ...utilityNav];
  const match = all
    .filter((item) => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return match?.label ?? 'Pocket Watcher';
}

// Bottom tab bar: the four most-used destinations plus "More" for the rest.
const tabNav = ['/', '/transactions', '/inbox', '/uploads'];

function BottomTabBar({ onMore }: { onMore: () => void }) {
  const { pathname } = useLocation();
  const tabs = primaryNav.filter((item) => tabNav.includes(item.to));
  const inMore = !tabs.some((t) => (t.to === '/' ? pathname === '/' : pathname.startsWith(t.to)));
  return (
    <nav className="flex shrink-0 border-t bg-sidebar pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            cn(
              'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
              isActive ? 'text-foreground' : 'text-muted-foreground'
            )
          }
        >
          <Icon className="h-5 w-5" />
          {label}
          {badge === 'attention' && (
            <AttentionBadge className="absolute top-1 left-1/2 ml-2 w-auto justify-start" />
          )}
        </NavLink>
      ))}
      <button
        type="button"
        onClick={onMore}
        className={cn(
          'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
          inMore ? 'text-foreground' : 'text-muted-foreground'
        )}
      >
        <MoreHorizontal className="h-5 w-5" />
        More
      </button>
    </nav>
  );
}

export function AppLayout() {
  const navigate = useNavigate();
  const { data: accounts, isSuccess } = useAccounts();
  const { nav } = useDevVariants();
  const [menuOpen, setMenuOpen] = useState(false);
  const title = usePageTitle();

  // New users land in the onboarding wizard the first time they have no
  // accounts — unless they chose "Skip for now" this session.
  useEffect(() => {
    if (
      isSuccess &&
      accounts &&
      accounts.length === 0 &&
      !sessionStorage.getItem('pw_onboarding_skipped')
    ) {
      navigate('/onboarding', { replace: true });
    }
  }, [isSuccess, accounts, navigate]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-56 shrink-0 flex-col border-r bg-sidebar md:flex">
        <div className="flex h-14 items-center border-b px-4">
          <span className="text-sm font-semibold tracking-tight">Pocket Watcher</span>
        </div>
        <SidebarBody />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-sidebar px-2 md:hidden">
          {nav === 'drawer' ? (
            <Button
              variant="ghost"
              size="icon"
              className="size-10"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-5" />
            </Button>
          ) : (
            <span className="w-2" />
          )}
          <span className="truncate text-base font-semibold">{title}</span>
          {nav === 'drawer' && (
            <AttentionBadge className="ml-auto mr-2 w-auto" />
          )}
        </header>
        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          {DEMO_MODE && <DemoBanner />}
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
        {nav === 'tabs' && <BottomTabBar onMore={() => setMenuOpen(true)} />}
      </div>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side={nav === 'tabs' ? 'bottom' : 'left'}>
          <div className="flex h-14 shrink-0 items-center border-b px-4">
            <SheetTitle className="text-sm font-semibold tracking-tight">Pocket Watcher</SheetTitle>
            <SheetDescription className="sr-only">Site navigation</SheetDescription>
          </div>
          <SidebarBody onNavigate={closeMenu} />
        </SheetContent>
      </Sheet>
      <DevVariantToggle />
    </div>
  );
}
