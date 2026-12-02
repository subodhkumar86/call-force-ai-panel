import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Wallet, Bot, PhoneCall } from 'lucide-react';
import { api } from '../lib/api';
import type { Agent, CallTransaction, Organization, PackagePurchase, PaginatedResponse } from '../types';

export function OrganizationDetailPage() {
  const { id } = useParams();
  const [org, setOrg] = useState<Organization | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [transactions, setTransactions] = useState<PaginatedResponse<CallTransaction> | null>(null);
  const [purchases, setPurchases] = useState<PackagePurchase[]>([]);
  const [txPage, setTxPage] = useState(1);

  useEffect(() => {
    api.get(`/organizations/${id}`, { params: { tx_page: txPage } }).then((res) => {
      setOrg(res.data.organization);
      setAgents(res.data.agents);
      setTransactions(res.data.transactions);
      setPurchases(res.data.purchases);
    });
  }, [id, txPage]);

  if (!org) return <div className="p-8 text-slate-500">Loading organization details...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/organizations" className="p-2 rounded-lg border bg-white hover:bg-slate-50">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
          <p className="text-sm text-slate-500">{org.email} • Max Concurrency: {org.max_concurrent_calls}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Wallet Balance</div>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{Number(org.wallet_balance).toLocaleString()} credits</div>
          </div>
          <Wallet className="w-7 h-7 text-emerald-500" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Voice Agents</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{agents.length}</div>
          </div>
          <Bot className="w-7 h-7 text-indigo-500" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Package Purchases</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{purchases.length}</div>
          </div>
          <PhoneCall className="w-7 h-7 text-cyan-500" />
        </div>
      </div>

      {/* Agents */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900">Agents</div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Direction</th>
              <th className="p-3">Type</th>
              <th className="p-3">Voice</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {agents.map((a) => (
              <tr key={a.id}>
                <td className="p-3 font-medium">{a.name}</td>
                <td className="p-3 font-mono text-xs">{a.phone_number || '—'}</td>
                <td className="p-3 capitalize">{a.direction}</td>
                <td className="p-3 uppercase text-xs">{a.call_type}</td>
                <td className="p-3 text-xs">{a.voice}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${a.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                    {a.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Transactions */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-slate-900">Call Transactions</div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Call SID</th>
              <th className="p-3">Agent</th>
              <th className="p-3">Duration</th>
              <th className="p-3">Cost</th>
              <th className="p-3">Revenue</th>
              <th className="p-3">Profit</th>
              <th className="p-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {transactions?.data.map((tx) => (
              <tr key={tx.id}>
                <td className="p-3 font-mono text-xs">{tx.call_sid}</td>
                <td className="p-3">{tx.agent?.name}</td>
                <td className="p-3">{tx.duration_seconds}s</td>
                <td className="p-3 text-rose-600">${Number(tx.cost).toFixed(4)}</td>
                <td className="p-3 text-emerald-600">${Number(tx.revenue).toFixed(4)}</td>
                <td className={`p-3 font-medium ${Number(tx.profit) >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  ${Number(tx.profit).toFixed(4)}
                </td>
                <td className="p-3 text-xs text-slate-500">{new Date(tx.called_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {transactions && transactions.last_page > 1 && (
          <div className="p-3 border-t flex justify-between items-center text-xs text-slate-600">
            <span>Page {transactions.current_page} of {transactions.last_page}</span>
            <div className="flex gap-2">
              <button disabled={txPage <= 1} onClick={() => setTxPage((p) => p - 1)} className="px-2.5 py-1 border rounded disabled:opacity-40 cursor-pointer">Prev</button>
              <button disabled={txPage >= transactions.last_page} onClick={() => setTxPage((p) => p + 1)} className="px-2.5 py-1 border rounded disabled:opacity-40 cursor-pointer">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
