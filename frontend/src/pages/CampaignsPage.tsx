import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Pause, Play, Square, Download, Eye, Upload } from 'lucide-react';
import { api, downloadBlob } from '../lib/api';
import type { Agent, Campaign, CampaignContact, Organization, PaginatedResponse } from '../types';

export function CampaignsPage() {
  const [res, setRes] = useState<PaginatedResponse<Campaign> | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);

  const [orgFilter, setOrgFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [formOrgId, setFormOrgId] = useState('');
  const [formAgentId, setFormAgentId] = useState('');
  const [formName, setFormName] = useState('');
  const [formOutboundNumber, setFormOutboundNumber] = useState('+14155550100');
  const [formFile, setFormFile] = useState<File | null>(null);
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Detail modal
  const [detailCampaign, setDetailCampaign] = useState<Campaign | null>(null);
  const [detailCounts, setDetailCounts] = useState<Record<string, number>>({});
  const [detailContacts, setDetailContacts] = useState<PaginatedResponse<CampaignContact> | null>(null);

  const fetchCampaigns = async (targetPage = page) => {
    const { data } = await api.get('/campaigns', {
      params: {
        page: targetPage,
        organization_id: orgFilter || undefined,
        status: statusFilter || undefined,
        search: search || undefined,
      },
    });
    setRes(data);
  };

  useEffect(() => {
    api.get('/organizations', { params: { per_page: 100, status: 'active' } }).then((r) => {
      setOrgs(r.data.data);
      if (r.data.data.length) setFormOrgId(String(r.data.data[0].id));
    });
  }, []);

  useEffect(() => {
    if (!formOrgId) return;
    api.get('/agents', { params: { organization_id: formOrgId, status: 'active', per_page: 100 } }).then((r) => {
      setAgents(r.data.data);
      setFormAgentId(r.data.data[0]?.id ? String(r.data.data[0].id) : '');
    });
  }, [formOrgId]);

  useEffect(() => {
    fetchCampaigns(page);
  }, [page, orgFilter, statusFilter]);

  // Auto-poll live campaign progress every 4s while any visible campaign is running
  useEffect(() => {
    const hasRunning = res?.data.some((c) => c.status === 'running') || detailCampaign?.status === 'running';
    if (!hasRunning) return;
    const timer = setInterval(() => {
      fetchCampaigns(page);
      if (detailCampaign) openDetail(detailCampaign.id);
    }, 4000);
    return () => clearInterval(timer);
  }, [res, detailCampaign, page]);

  const openDetail = async (id: number) => {
    const { data } = await api.get(`/campaigns/${id}`);
    setDetailCampaign(data.campaign);
    setDetailCounts(data.status_counts);
    setDetailContacts(data.contacts);
  };

  const createCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (!formFile) {
      setCreateError('Please select a CSV or Excel contact file.');
      return;
    }
    setCreateError('');
    setCreating(true);
    try {
      const fd = new FormData();
      fd.append('organization_id', formOrgId);
      fd.append('agent_id', formAgentId);
      fd.append('name', formName);
      fd.append('outbound_number', formOutboundNumber);
      fd.append('file', formFile);

      await api.post('/campaigns', fd);
      setCreateOpen(false);
      setFormName('');
      setFormFile(null);
      fetchCampaigns(1);
    } catch (err: any) {
      setCreateError(err.response?.data?.message || 'Failed to create campaign.');
    } finally {
      setCreating(false);
    }
  };

  const controlCampaign = async (id: number, action: 'pause' | 'resume' | 'stop') => {
    await api.post(`/campaigns/${id}/${action}`);
    fetchCampaigns(page);
    if (detailCampaign?.id === id) openDetail(id);
  };

  const statusBadge = (s: string) => {
    const map: Record<string, string> = {
      running: 'bg-indigo-100 text-indigo-700',
      paused: 'bg-amber-100 text-amber-700',
      completed: 'bg-emerald-100 text-emerald-700',
      stopped: 'bg-rose-100 text-rose-700',
      pending: 'bg-slate-200 text-slate-700',
    };
    return map[s] || 'bg-slate-100 text-slate-700';
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Outbound Calling Campaigns</h1>
          <p className="text-sm text-slate-500">Upload CSV/Excel lists, enforce E.164 & concurrency limits, and control live dialing</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium flex items-center gap-2 cursor-pointer">
          <Plus className="w-4 h-4" /> New Campaign
        </button>
      </div>

      <div className="bg-white rounded-xl border p-4 flex flex-wrap gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fetchCampaigns(1)} placeholder="Search campaign or number..." className="px-3 py-2 text-sm border rounded-lg flex-1 min-w-[200px]" />
        <select value={orgFilter} onChange={(e) => { setOrgFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border rounded-lg max-w-[200px]">
          <option value="">All Organizations</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border rounded-lg">
          <option value="">All Statuses</option>
          <option value="running">Running</option>
          <option value="paused">Paused</option>
          <option value="completed">Completed</option>
          <option value="stopped">Stopped</option>
        </select>
        <button onClick={() => fetchCampaigns(1)} className="px-4 py-2 bg-slate-900 text-white text-sm rounded-lg cursor-pointer">Filter</button>
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Campaign</th>
              <th className="p-3">Organization / Agent</th>
              <th className="p-3">Status</th>
              <th className="p-3">Progress Counts</th>
              <th className="p-3 text-right">Controls & Report</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res?.data.map((c) => {
              const counts = c.status_counts || {};
              const done = (counts.ended || 0) + (counts.declined || 0) + (counts.unanswered || 0) + (counts.failed || 0) + (counts.cancelled || 0);
              return (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="text-xs font-mono text-slate-500">{c.outbound_number}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-medium">{c.organization?.name}</div>
                    <div className="text-xs text-slate-500">{c.agent?.name}</div>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${statusBadge(c.status)}`}>{c.status}</span>
                  </td>
                  <td className="p-3 text-xs">
                    <div className="font-medium text-slate-800">{done} / {c.total_contacts} processed</div>
                    <div className="flex flex-wrap gap-1.5 mt-1 text-[11px] text-slate-500">
                      <span>Ended: {counts.ended || 0}</span>
                      <span>• Pending: {counts.pending || 0}</span>
                      <span>• Unans: {counts.unanswered || 0}</span>
                      <span>• Decl: {counts.declined || 0}</span>
                      <span>• Fail: {counts.failed || 0}</span>
                    </div>
                  </td>
                  <td className="p-3 text-right space-x-1">
                    <button onClick={() => openDetail(c.id)} title="View Contacts" className="p-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"><Eye className="w-4 h-4" /></button>
                    {c.status === 'running' && (
                      <button onClick={() => controlCampaign(c.id, 'pause')} title="Pause" className="p-1.5 rounded hover:bg-amber-50 text-amber-600 cursor-pointer"><Pause className="w-4 h-4" /></button>
                    )}
                    {c.status === 'paused' && (
                      <button onClick={() => controlCampaign(c.id, 'resume')} title="Resume" className="p-1.5 rounded hover:bg-emerald-50 text-emerald-600 cursor-pointer"><Play className="w-4 h-4" /></button>
                    )}
                    {['pending', 'running', 'paused'].includes(c.status) && (
                      <button onClick={() => controlCampaign(c.id, 'stop')} title="Stop" className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"><Square className="w-4 h-4" /></button>
                    )}
                    <button onClick={() => downloadBlob(`/campaigns/${c.id}/report`, `campaign-${c.id}.csv`, { format: 'csv' })} title="CSV Report" className="p-1.5 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"><Download className="w-4 h-4" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Create Campaign Modal */}
      {createOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={createCampaign} className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold">Launch Outbound Campaign</h2>
            {createError && <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">{createError}</div>}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Organization</label>
              <select value={formOrgId} onChange={(e) => setFormOrgId(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Active Agent</label>
              <select required value={formAgentId} onChange={(e) => setFormAgentId(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.call_type.toUpperCase()})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Campaign Name</label>
              <input required value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Q1 Renewal Outreach" className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Outbound Caller ID (E.164)</label>
              <input required value={formOutboundNumber} onChange={(e) => setFormOutboundNumber(e.target.value)} placeholder="+14155550100" className="w-full px-3 py-2 border rounded-lg text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Contact List (CSV or Excel: phone, name, context, ...)</label>
              <label className="flex items-center justify-center gap-2 px-3 py-4 border-2 border-dashed rounded-lg text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
                <Upload className="w-4 h-4" />
                <span>{formFile ? formFile.name : 'Choose .csv, .xlsx, or .xls file'}</span>
                <input type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => setFormFile(e.target.files?.[0] || null)} />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm border rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={creating} className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg cursor-pointer">{creating ? 'Uploading...' : 'Start Campaign'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Campaign Detail Modal */}
      {detailCampaign && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">{detailCampaign.name}</h2>
                <p className="text-xs text-slate-500">{detailCampaign.organization?.name} • {detailCampaign.agent?.name} • Status: {detailCampaign.status}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => downloadBlob(`/campaigns/${detailCampaign.id}/report`, `campaign-${detailCampaign.id}.xlsx`, { format: 'xlsx' })} className="px-3 py-1.5 text-xs border rounded-lg cursor-pointer">Export Excel</button>
                <button onClick={() => setDetailCampaign(null)} className="px-3 py-1.5 text-xs bg-slate-900 text-white rounded-lg cursor-pointer">Close</button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {Object.entries(detailCounts).map(([st, cnt]) => (
                <span key={st} className="px-2.5 py-1 rounded-full bg-slate-100 font-medium">{st}: {cnt}</span>
              ))}
            </div>

            <table className="w-full text-xs text-left border rounded-lg overflow-hidden">
              <thead className="bg-slate-50 border-b uppercase text-slate-500">
                <tr>
                  <th className="p-2.5">Phone</th>
                  <th className="p-2.5">Name</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Attempts</th>
                  <th className="p-2.5">Duration</th>
                  <th className="p-2.5">Error / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {detailContacts?.data.map((ct) => (
                  <tr key={ct.id}>
                    <td className="p-2.5 font-mono">{ct.phone}</td>
                    <td className="p-2.5">{ct.name || '—'}</td>
                    <td className="p-2.5 font-semibold">{ct.status}</td>
                    <td className="p-2.5">{ct.attempts}</td>
                    <td className="p-2.5">{ct.duration_seconds}s</td>
                    <td className="p-2.5 text-slate-500">{ct.last_error || '—'}</td>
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
