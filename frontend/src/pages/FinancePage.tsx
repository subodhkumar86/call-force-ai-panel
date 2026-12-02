import { useEffect, useState } from 'react';
import { Download, Mail } from 'lucide-react';
import { api, downloadBlob } from '../lib/api';
import type { CallTransaction, Organization, PaginatedResponse } from '../types';

interface OrgTotal {
  id: number;
  name: string;
  status: string;
  total_calls: number;
  total_cost: number;
  total_revenue: number;
  total_profit: number;
  margin_percent: number;
}

export function FinancePage() {
  const [tab, setTab] = useState<'ledger' | 'orgs'>('ledger');
  const [orgs, setOrgs] = useState<Organization[]>([]);

  // Ledger state
  const [ledger, setLedger] = useState<PaginatedResponse<CallTransaction> | null>(null);
  const [summary, setSummary] = useState({ total_calls: 0, total_cost: 0, total_revenue: 0, total_profit: 0 });
  const [ledgerPage, setLedgerPage] = useState(1);
  const [orgFilter, setOrgFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [profitFilter, setProfitFilter] = useState('');

  // Org totals state
  const [orgTotals, setOrgTotals] = useState<PaginatedResponse<OrgTotal> | null>(null);
  const [orgPage, setOrgPage] = useState(1);
  const [orgProfitFilter, setOrgProfitFilter] = useState('');
  const [orgSearch, setOrgSearch] = useState('');

  const [reportEmail, setReportEmail] = useState('finance@callforce.local');
  const [reportMsg, setReportMsg] = useState('');

  useEffect(() => {
    api.get('/organizations', { params: { per_page: 100 } }).then((r) => setOrgs(r.data.data));
  }, []);

  useEffect(() => {
    if (tab !== 'ledger') return;
    api.get('/finance/ledger', {
      params: {
        page: ledgerPage,
        organization_id: orgFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        profit_filter: profitFilter || undefined,
      },
    }).then((r) => {
      setLedger(r.data.transactions);
      setSummary(r.data.summary);
    });
  }, [tab, ledgerPage, orgFilter, dateFrom, dateTo, profitFilter]);

  useEffect(() => {
    if (tab !== 'orgs') return;
    api.get('/finance/organizations', {
      params: {
        page: orgPage,
        profit_filter: orgProfitFilter || undefined,
        search: orgSearch || undefined,
      },
    }).then((r) => setOrgTotals(r.data));
  }, [tab, orgPage, orgProfitFilter, orgSearch]);

  const queueMonthlyReport = async () => {
    const { data } = await api.post('/finance/monthly-report', { email: reportEmail });
    setReportMsg(data.message);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Finance & Margin Ledger</h1>
          <p className="text-sm text-slate-500">Per-call cost/revenue ledger and organization-level profitability</p>
        </div>
        <div className="flex items-center gap-2">
          <input value={reportEmail} onChange={(e) => setReportEmail(e.target.value)} className="px-3 py-2 text-sm border rounded-lg bg-white" placeholder="Report email" />
          <button onClick={queueMonthlyReport} className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium flex items-center gap-2 cursor-pointer">
            <Mail className="w-4 h-4" /> Queue Monthly Report
          </button>
        </div>
      </div>

      {reportMsg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">{reportMsg}</div>}

      <div className="flex gap-2 border-b border-slate-200">
        <button onClick={() => setTab('ledger')} className={`px-4 py-2 text-sm font-medium border-b-2 cursor-pointer ${tab === 'ledger' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-600'}`}>
          Per-Call Ledger
        </button>
        <button onClick={() => setTab('orgs')} className={`px-4 py-2 text-sm font-medium border-b-2 cursor-pointer ${tab === 'orgs' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-600'}`}>
          Organization Totals & Margin %
        </button>
      </div>

      {tab === 'ledger' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Filtered Calls</div><div className="text-xl font-bold">{summary.total_calls.toLocaleString()}</div></div>
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Revenue</div><div className="text-xl font-bold text-emerald-600">${summary.total_revenue.toFixed(2)}</div></div>
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Cost</div><div className="text-xl font-bold text-rose-600">${summary.total_cost.toFixed(2)}</div></div>
            <div className="bg-white p-4 rounded-xl border"><div className="text-xs text-slate-500">Net Profit</div><div className="text-xl font-bold">${summary.total_profit.toFixed(2)}</div></div>
          </div>

          <div className="bg-white p-4 rounded-xl border flex flex-wrap gap-3 items-center justify-between">
            <div className="flex flex-wrap gap-3">
              <select value={orgFilter} onChange={(e) => { setOrgFilter(e.target.value); setLedgerPage(1); }} className="px-3 py-2 text-sm border rounded-lg max-w-[200px]">
                <option value="">All Organizations</option>
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
              <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setLedgerPage(1); }} className="px-3 py-2 text-sm border rounded-lg" />
              <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setLedgerPage(1); }} className="px-3 py-2 text-sm border rounded-lg" />
              <select value={profitFilter} onChange={(e) => { setProfitFilter(e.target.value); setLedgerPage(1); }} className="px-3 py-2 text-sm border rounded-lg">
                <option value="">All Profit/Loss</option>
                <option value="profit">Profit Only</option>
                <option value="loss">Loss Only</option>
              </select>
            </div>
            <button
              onClick={() => downloadBlob('/finance/ledger/export', 'call-ledger.csv', { organization_id: orgFilter || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined, profit_filter: profitFilter || undefined })}
              className="px-3.5 py-2 border rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Export CSV
            </button>
          </div>

          <div className="bg-white rounded-xl border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Organization</th>
                  <th className="p-3">Agent</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Cost</th>
                  <th className="p-3">Revenue</th>
                  <th className="p-3">Profit/Loss</th>
                  <th className="p-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger?.data.map((tx) => (
                  <tr key={tx.id}>
                    <td className="p-3 font-medium">{tx.organization?.name}</td>
                    <td className="p-3 text-slate-600">{tx.agent?.name}</td>
                    <td className="p-3">{tx.duration_seconds}s</td>
                    <td className="p-3 text-rose-600">${Number(tx.cost).toFixed(4)}</td>
                    <td className="p-3 text-emerald-600">${Number(tx.revenue).toFixed(4)}</td>
                    <td className={`p-3 font-semibold ${Number(tx.profit) >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      ${Number(tx.profit).toFixed(4)}
                    </td>
                    <td className="p-3 text-xs text-slate-500">{new Date(tx.called_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {ledger && ledger.last_page > 1 && (
            <div className="flex justify-between items-center text-sm text-slate-600">
              <span>Page {ledger.current_page} of {ledger.last_page} ({ledger.total.toLocaleString()} rows)</span>
              <div className="flex gap-2">
                <button disabled={ledgerPage <= 1} onClick={() => setLedgerPage((p) => p - 1)} className="px-3 py-1.5 border rounded bg-white disabled:opacity-40 cursor-pointer">Prev</button>
                <button disabled={ledgerPage >= ledger.last_page} onClick={() => setLedgerPage((p) => p + 1)} className="px-3 py-1.5 border rounded bg-white disabled:opacity-40 cursor-pointer">Next</button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border flex flex-wrap gap-3">
            <input value={orgSearch} onChange={(e) => { setOrgSearch(e.target.value); setOrgPage(1); }} placeholder="Search organization..." className="px-3 py-2 text-sm border rounded-lg flex-1 min-w-[200px]" />
            <select value={orgProfitFilter} onChange={(e) => { setOrgProfitFilter(e.target.value); setOrgPage(1); }} className="px-3 py-2 text-sm border rounded-lg">
              <option value="">All Organizations</option>
              <option value="profit_only">Profit Only</option>
              <option value="loss_only">Loss Only</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-3">Organization</th>
                  <th className="p-3">Total Calls</th>
                  <th className="p-3">Total Cost</th>
                  <th className="p-3">Total Revenue</th>
                  <th className="p-3">Total Profit</th>
                  <th className="p-3">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orgTotals?.data.map((o) => (
                  <tr key={o.id}>
                    <td className="p-3 font-medium">{o.name}</td>
                    <td className="p-3">{o.total_calls.toLocaleString()}</td>
                    <td className="p-3 text-rose-600">${o.total_cost.toFixed(2)}</td>
                    <td className="p-3 text-emerald-600">${o.total_revenue.toFixed(2)}</td>
                    <td className={`p-3 font-semibold ${o.total_profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>${o.total_profit.toFixed(2)}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${o.margin_percent >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {o.margin_percent.toFixed(2)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
