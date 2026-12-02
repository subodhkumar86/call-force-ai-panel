import { useEffect, useState } from 'react';
import { Building2, Bot, PhoneCall, DollarSign, TrendingUp, PhoneOutgoing } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { api } from '../lib/api';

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
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard').then((res) => {
      setData(res.data);
      setLoading(false);
    });
  }, []);

  if (loading || !data) {
    return <div className="p-8 text-slate-500">Loading platform metrics...</div>;
  }

  const fmt = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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
      title: 'Profit (This Month)',
      value: fmt(data.this_month.profit),
      sub: `${data.active_campaigns} active campaigns`,
      icon: data.this_month.profit >= 0 ? TrendingUp : PhoneOutgoing,
      color: data.this_month.profit >= 0 ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Overview</h1>
        <p className="text-sm text-slate-500">Live operational and financial metrics across Call Force AI</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.title} className="bg-white rounded-xl border border-slate-200 p-5 flex items-start justify-between">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-slate-500">{c.title}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{c.value}</div>
                <div className="text-xs text-slate-500 mt-1">{c.sub}</div>
              </div>
              <div className={`p-2.5 rounded-lg ${c.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Monthly Revenue vs Cost (Last 12 Months)</h2>
          <p className="text-xs text-slate-500">Aggregated from per-call transactions</p>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthly_chart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: any) => `$${Number(v).toFixed(2)}`} />
              <Legend />
              <Bar dataKey="revenue" name="Revenue ($)" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="cost" name="Cost ($)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
