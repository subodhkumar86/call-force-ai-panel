import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Bot,
  Package,
  DollarSign,
  PhoneOutgoing,
  ShieldCheck,
  LogOut,
  PhoneCall,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Layout() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { to: '/organizations', label: 'Organizations', icon: Building2, show: true },
    { to: '/agents', label: 'Agents', icon: Bot, show: true },
    { to: '/packages', label: 'Packages & Billing', icon: Package, show: true },
    { to: '/finance', label: 'Finance', icon: DollarSign, show: hasRole('super_admin', 'finance') },
    { to: '/campaigns', label: 'Campaigns', icon: PhoneOutgoing, show: hasRole('super_admin', 'support') },
    { to: '/audit-logs', label: 'Audit & 2FA', icon: ShieldCheck, show: hasRole('super_admin', 'finance') },
  ].filter((i) => i.show);

  const roleColors: Record<string, string> = {
    super_admin: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
    finance: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    support: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center">
            <PhoneCall className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold tracking-tight text-white">Call Force AI</div>
            <div className="text-xs text-slate-400">Staff Control Panel</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div>
            <div className="text-sm font-medium text-white truncate">{user?.name}</div>
            <div className="text-xs text-slate-400 truncate">{user?.email}</div>
            <span
              className={`inline-block mt-1.5 text-[11px] px-2 py-0.5 rounded border uppercase tracking-wider font-semibold ${
                roleColors[user?.role ?? ''] ?? 'bg-slate-700 text-slate-300'
              }`}
            >
              {user?.role?.replace('_', ' ')}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 overflow-x-hidden">
        <div className="max-w-7xl mx-auto p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
