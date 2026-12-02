import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Bot, PhoneCall, DollarSign, TrendingUp, PhoneOutgoing, ArrowRight } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

interface DashboardData {
  organizations: { active: number; inactive: number };
  agents: { active: number; total: number };
  this_month: { calls: number; revenue: number; cost: number; profit: number };
  all_time: { calls: number; revenue: number; cost: number; profit: number };
  active_campaigns: number;
  monthly_chart: Array<{
    month: string;
    label: string;
    revenue: number;
    cost: number;
    profit: number;
    calls: number;
  }>;
}

export function DashboardPage() {
  const { hasRole } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard').then((res) => {
      setData(res.data);
      setLoading(false);
    });
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-slate-200 rounded-lg" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-28 bg-white rounded-2xl border border-slate-200" />
          ))}
        </div>
        <div className="h-80 bg-white rounded-2xl border border-slate-200" />
      </div>
    );
  }

  const fmt = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const monthMargin =
    data.this_month.revenue > 0 ? ((data.this_month.profit / data.this_month.revenue) * 100).toFixed(1) : '0.0';

  const cards = [
    {
      title: 'Organizations',
      value: `${data.organizations.active} Active`,
      sub: `${data.organizations.inactive} Inactive`,
      icon: Building2,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      title: 'Active Agents',
      value: data.agents.active.toLocaleString(),
      sub: `of ${data.agents.total.toLocaleString()} total agents`,
      icon: Bot,
      color: 'text-cyan-600 bg-cyan-50',
    },
    {
      title: 'Calls This Month',
      value: data.this_month.calls.toLocaleString(),
      sub: `${data.all_time.calls.toLocaleString()} all-time calls`,
      icon: PhoneCall,
      color: 'text-violet-600 bg-violet-50',
    },
    {
      title: 'Revenue (This Month)',
      value: fmt(data.this_month.revenue),
      sub: `All-time: ${fmt(data.all_time.revenue)}`,
      icon: DollarSign,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      title: 'Cost (This Month)',
      value: fmt(data.this_month.cost),
      sub: `All-time: ${fmt(data.all_time.cost)}`,
      icon: DollarSign,
      color: 'text-rose-600 bg-rose-50',
    },
    {
      title: 'Net Profit (This Month)',
      value: fmt(data.this_month.profit),
      sub: `${monthMargin}% margin • ${data.active_campaigns} active campaigns`,
      icon: data.this_month.profit >= 0 ? TrendingUp : PhoneOutgoing,
      color: data.this_month.profit >= 0 ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Overview</h1>
          <p className="text-sm text-slate-500">Live operational and financial metrics across Call Force AI</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/organizations" className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center gap-1.5">
            Organizations <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          {hasRole('super_admin', 'support') && (
            <Link to="/campaigns" className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5">
              Campaigns <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.title} className="bg-white rounded-2xl border border-slate-200 p-5 flex items-start justify-between shadow-xs hover:shadow-sm transition">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{c.title}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1.5">{c.value}</div>
                <div className="text-xs text-slate-500 mt-1">{c.sub}</div>
              </div>
              <div className={`p-3 rounded-xl ${c.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Monthly Revenue vs Cost (Last 12 Months)</h2>
            <p className="text-xs text-slate-500">Aggregated from per-call transactions</p>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly_chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0', fontSize: 12 }}
                  formatter={(v: any) => `$${Number(v).toFixed(2)}`}
                />
                <Legend />
                <Bar dataKey="revenue" name="Revenue ($)" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="cost" name="Cost ($)" fill="#f43f5e" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Net Profit Trend</h2>
            <p className="text-xs text-slate-500">Monthly net margin dollars</p>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthly_chart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: '#e2e8f0', fontSize: 12 }}
                  formatter={(v: any) => `$${Number(v).toFixed(2)}`}
                />
                <Area type="monotone" dataKey="profit" name="Profit ($)" stroke="#6366f1" fill="#6366f1" fillOpacity={0.18} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
