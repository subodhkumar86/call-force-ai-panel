import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Edit2, Trash2, Search } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { Agent, Organization, PaginatedResponse } from '../types';

const VOICES = ['aurora-en', 'atlas-deep', 'lyra-warm', 'orion-pro', 'nova-clear'];
const LANG_OPTIONS = ['en', 'es', 'fr', 'de', 'hi', 'pt'];

export function AgentsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('super_admin', 'support');

  const [res, setRes] = useState<PaginatedResponse<Agent> | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [page, setPage] = useState(1);

  const [orgFilter, setOrgFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [callTypeFilter, setCallTypeFilter] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [form, setForm] = useState({
    organization_id: '',
    name: '',
    phone_number: '',
    voice: 'aurora-en',
    languages: ['en'] as string[],
    direction: 'inbound' as 'inbound' | 'outbound',
    call_type: 'web' as 'sip' | 'web',
    status: 'active' as 'active' | 'inactive',
    transfer_enabled: false,
    transfer_target: '',
    transfer_condition: '',
  });

  const fetchAgents = async (targetPage = page) => {
    const { data } = await api.get('/agents', {
      params: {
        page: targetPage,
        organization_id: orgFilter || undefined,
        status: statusFilter || undefined,
        direction: directionFilter || undefined,
        call_type: callTypeFilter || undefined,
        search: search || undefined,
      },
    });
    setRes(data);
  };

  useEffect(() => {
    api.get('/organizations', { params: { per_page: 100 } }).then((r) => setOrgs(r.data.data));
  }, []);

  useEffect(() => {
    fetchAgents(page);
  }, [page, orgFilter, statusFilter, directionFilter, callTypeFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      organization_id: orgs[0]?.id ? String(orgs[0].id) : '',
      name: '',
      phone_number: '+14155550150',
      voice: 'aurora-en',
      languages: ['en'],
      direction: 'outbound',
      call_type: 'sip',
      status: 'active',
      transfer_enabled: false,
      transfer_target: '',
      transfer_condition: '',
    });
    setModalOpen(true);
  };

  const openEdit = (a: Agent) => {
    setEditing(a);
    setForm({
      organization_id: String(a.organization_id),
      name: a.name,
      phone_number: a.phone_number || '',
      voice: a.voice,
      languages: a.languages?.length ? a.languages : ['en'],
      direction: a.direction,
      call_type: a.call_type,
      status: a.status,
      transfer_enabled: !!a.call_transfer_settings?.enabled,
      transfer_target: a.call_transfer_settings?.target_number || '',
      transfer_condition: a.call_transfer_settings?.condition || '',
    });
    setModalOpen(true);
  };

  const saveAgent = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      organization_id: Number(form.organization_id),
      name: form.name,
      phone_number: form.phone_number || null,
      voice: form.voice,
      languages: form.languages,
      direction: form.direction,
      call_type: form.call_type,
      status: form.status,
      call_transfer_settings: {
        enabled: form.transfer_enabled,
        target_number: form.transfer_enabled ? form.transfer_target : null,
        condition: form.transfer_enabled ? form.transfer_condition : null,
        timeout_seconds: 25,
      },
    };
    if (editing) {
      await api.put(`/agents/${editing.id}`, payload);
    } else {
      await api.post('/agents', payload);
    }
    setModalOpen(false);
    fetchAgents();
  };

  const deleteAgent = async (a: Agent) => {
    if (!confirm(`Delete agent "${a.name}"?`)) return;
    await api.delete(`/agents/${a.id}`);
    fetchAgents();
  };

  const toggleLang = (lang: string) => {
    setForm((prev) => ({
      ...prev,
      languages: prev.languages.includes(lang)
        ? prev.languages.filter((l) => l !== lang)
        : [...prev.languages, lang],
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Voice Agents</h1>
          <p className="text-sm text-slate-500">Filter by organization, direction, call type, and manage transfer rules</p>
        </div>
        {canEdit && (
          <button onClick={openCreate} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center gap-2 cursor-pointer">
            <Plus className="w-4 h-4" />
            New Agent
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); fetchAgents(1); }} className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search agent or phone..." className="w-full pl-9 pr-3 py-2 text-sm border rounded-lg" />
        </form>
        <select value={orgFilter} onChange={(e) => { setOrgFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border rounded-lg max-w-[200px]">
          <option value="">All Organizations</option>
          {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border rounded-lg">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select value={directionFilter} onChange={(e) => { setDirectionFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border rounded-lg">
          <option value="">All Directions</option>
          <option value="inbound">Inbound</option>
          <option value="outbound">Outbound</option>
        </select>
        <select value={callTypeFilter} onChange={(e) => { setCallTypeFilter(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border rounded-lg">
          <option value="">All Call Types</option>
          <option value="sip">SIP</option>
          <option value="web">Web</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Agent</th>
              <th className="p-3">Organization</th>
              <th className="p-3">Phone</th>
              <th className="p-3">Direction / Type</th>
              <th className="p-3">Voice / Langs</th>
              <th className="p-3">Transfer</th>
              <th className="p-3">Status</th>
              {canEdit && <th className="p-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {res?.data.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="p-3 font-medium text-slate-900">{a.name}</td>
                <td className="p-3 text-slate-600">{a.organization?.name}</td>
                <td className="p-3 font-mono text-xs">{a.phone_number || '—'}</td>
                <td className="p-3">
                  <span className="capitalize">{a.direction}</span> • <span className="uppercase text-xs font-semibold">{a.call_type}</span>
                </td>
                <td className="p-3 text-xs">{a.voice} ({(a.languages || []).join(', ')})</td>
                <td className="p-3 text-xs">
                  {a.call_transfer_settings?.enabled ? (
                    <span className="text-emerald-700 font-medium">To {a.call_transfer_settings.target_number}</span>
                  ) : (
                    <span className="text-slate-400">Off</span>
                  )}
                </td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${a.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                    {a.status}
                  </span>
                </td>
                {canEdit && (
                  <td className="p-3 text-right space-x-1">
                    <button onClick={() => openEdit(a)} className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => deleteAgent(a)} className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {res && res.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Page {res.current_page} of {res.last_page} ({res.total} agents)</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded border bg-white disabled:opacity-40 cursor-pointer">Prev</button>
            <button disabled={page >= res.last_page} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded border bg-white disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={saveAgent} className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-lg font-bold">{editing ? 'Edit Agent' : 'New Agent'}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Organization</label>
                <select required value={form.organization_id} onChange={(e) => setForm({ ...form, organization_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
                  {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Agent Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Phone Number</label>
                <input value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} placeholder="+14155550150" className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Voice</label>
                <select value={form.voice} onChange={(e) => setForm({ ...form, voice: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
                  {VOICES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Direction</label>
                <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as 'inbound' | 'outbound' })} className="w-full px-3 py-2 border rounded-lg text-sm">
                  <option value="inbound">Inbound</option>
                  <option value="outbound">Outbound</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Call Type</label>
                <select value={form.call_type} onChange={(e) => setForm({ ...form, call_type: e.target.value as 'sip' | 'web' })} className="w-full px-3 py-2 border rounded-lg text-sm">
                  <option value="sip">SIP</option>
                  <option value="web">Web</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })} className="w-full px-3 py-2 border rounded-lg text-sm">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Languages</label>
              <div className="flex flex-wrap gap-2">
                {LANG_OPTIONS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => toggleLang(l)}
                    className={`px-2.5 py-1 rounded text-xs font-medium border cursor-pointer ${form.languages.includes(l) ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-700'}`}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="border-t pt-3 space-y-2">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={form.transfer_enabled} onChange={(e) => setForm({ ...form, transfer_enabled: e.target.checked })} />
                Enable Call Transfer
              </label>
              {form.transfer_enabled && (
                <div className="grid grid-cols-2 gap-3">
                  <input placeholder="Target +14155550199" value={form.transfer_target} onChange={(e) => setForm({ ...form, transfer_target: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                  <input placeholder="Transfer condition" value={form.transfer_condition} onChange={(e) => setForm({ ...form, transfer_condition: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg cursor-pointer">Save Agent</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
