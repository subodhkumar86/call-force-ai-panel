import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Download, Search, Trash2, RotateCcw, Power, Edit2 } from 'lucide-react';
import { api, downloadBlob } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { Organization, PaginatedResponse } from '../types';

export function OrganizationsPage() {
  const { hasRole } = useAuth();
  const canEdit = hasRole('super_admin', 'support');
  const canDelete = hasRole('super_admin');

  const [res, setRes] = useState<PaginatedResponse<Organization> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [smsFilter, setSmsFilter] = useState('');
  const [transferFilter, setTransferFilter] = useState('');
  const [memoryFilter, setMemoryFilter] = useState('');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Organization | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    status: 'active',
    max_concurrent_calls: 3,
    sms_enabled: false,
    call_transfer_enabled: true,
    caller_memory_enabled: false,
  });

  const buildParams = (targetPage = page) => ({
    page: targetPage,
    search: search || undefined,
    status: status || undefined,
    created_from: createdFrom || undefined,
    created_to: createdTo || undefined,
    sms_enabled: smsFilter || undefined,
    call_transfer_enabled: transferFilter || undefined,
    caller_memory_enabled: memoryFilter || undefined,
  });

  const fetchOrgs = async (targetPage = page) => {
    setLoading(true);
    try {
      const { data } = await api.get('/organizations', { params: buildParams(targetPage) });
      setRes(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrgs(page);
  }, [page, status, createdFrom, createdTo, smsFilter, transferFilter, memoryFilter]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchOrgs(1);
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      status: 'active',
      max_concurrent_calls: 3,
      sms_enabled: false,
      call_transfer_enabled: true,
      caller_memory_enabled: false,
    });
    setModalOpen(true);
  };

  const openEdit = (org: Organization) => {
    setEditing(org);
    setForm({
      name: org.name,
      email: org.email,
      status: org.status,
      max_concurrent_calls: org.max_concurrent_calls,
      sms_enabled: org.sms_enabled,
      call_transfer_enabled: org.call_transfer_enabled,
      caller_memory_enabled: org.caller_memory_enabled,
    });
    setModalOpen(true);
  };

  const saveOrg = async (e: FormEvent) => {
    e.preventDefault();
    if (editing) {
      await api.put(`/organizations/${editing.id}`, form);
    } else {
      await api.post('/organizations', form);
    }
    setModalOpen(false);
    fetchOrgs();
  };

  const toggleStatus = async (org: Organization) => {
    await api.patch(`/organizations/${org.id}/toggle-status`);
    fetchOrgs();
  };

  const softDelete = async (org: Organization) => {
    if (!confirm(`Soft-delete "${org.name}"?`)) return;
    await api.delete(`/organizations/${org.id}`);
    fetchOrgs();
  };

  const restoreOrg = async (org: Organization) => {
    await api.post(`/organizations/${org.id}/restore`);
    fetchOrgs();
  };

  const runBulk = async (action: 'activate' | 'deactivate' | 'delete') => {
    if (selectedIds.length === 0) return;
    if (action === 'delete' && !confirm(`Soft-delete ${selectedIds.length} organizations?`)) return;
    await api.post('/organizations/bulk-action', { ids: selectedIds, action });
    setSelectedIds([]);
    fetchOrgs();
  };

  const toggleSelectAll = () => {
    if (!res) return;
    if (selectedIds.length === res.data.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(res.data.map((o) => o.id));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Organizations</h1>
          <p className="text-sm text-slate-500">Manage customer organizations, wallets, and feature entitlements</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => downloadBlob('/organizations/export', 'organizations.csv', buildParams(1))}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          {canEdit && (
            <button
              onClick={openCreate}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Organization
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search name, email, or slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border border-slate-300 rounded-lg">
            <option value="">All Active/Inactive</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="trashed">Soft-Deleted</option>
          </select>
          <input type="date" value={createdFrom} onChange={(e) => { setCreatedFrom(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" title="Created From" />
          <input type="date" value={createdTo} onChange={(e) => { setCreatedTo(e.target.value); setPage(1); }} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" title="Created To" />
          <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg cursor-pointer">Search</button>
        </form>

        <div className="flex flex-wrap gap-3 text-xs">
          <select value={smsFilter} onChange={(e) => { setSmsFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 border border-slate-300 rounded-lg">
            <option value="">SMS: Any</option>
            <option value="1">SMS: Enabled</option>
            <option value="0">SMS: Disabled</option>
          </select>
          <select value={transferFilter} onChange={(e) => { setTransferFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 border border-slate-300 rounded-lg">
            <option value="">Call Transfer: Any</option>
            <option value="1">Call Transfer: Enabled</option>
            <option value="0">Call Transfer: Disabled</option>
          </select>
          <select value={memoryFilter} onChange={(e) => { setMemoryFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 border border-slate-300 rounded-lg">
            <option value="">Caller Memory: Any</option>
            <option value="1">Caller Memory: Enabled</option>
            <option value="0">Caller Memory: Disabled</option>
          </select>
        </div>
      </div>

      {/* Bulk actions */}
      {canEdit && selectedIds.length > 0 && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-4 py-2.5 flex items-center justify-between">
          <span className="text-sm font-medium text-indigo-900">{selectedIds.length} selected</span>
          <div className="flex gap-2">
            <button onClick={() => runBulk('activate')} className="px-3 py-1 bg-emerald-600 text-white text-xs font-medium rounded cursor-pointer">Activate</button>
            <button onClick={() => runBulk('deactivate')} className="px-3 py-1 bg-amber-600 text-white text-xs font-medium rounded cursor-pointer">Deactivate</button>
            {canDelete && (
              <button onClick={() => runBulk('delete')} className="px-3 py-1 bg-rose-600 text-white text-xs font-medium rounded cursor-pointer">Soft Delete</button>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              {canEdit && (
                <th className="p-3 w-10">
                  <input type="checkbox" checked={!!res && res.data.length > 0 && selectedIds.length === res.data.length} onChange={toggleSelectAll} />
                </th>
              )}
              <th className="p-3">Organization</th>
              <th className="p-3">Status</th>
              <th className="p-3">Wallet</th>
              <th className="p-3">Agents</th>
              <th className="p-3">Features</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={7} className="p-6 text-center text-slate-400">Loading...</td></tr>
            ) : res?.data.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-slate-400">No organizations match filters.</td></tr>
            ) : (
              res?.data.map((org) => (
                <tr key={org.id} className="hover:bg-slate-50">
                  {canEdit && (
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(org.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) => (e.target.checked ? [...prev, org.id] : prev.filter((id) => id !== org.id)))
                        }
                      />
                    </td>
                  )}
                  <td className="p-3">
                    <Link to={`/organizations/${org.id}`} className="font-semibold text-indigo-600 hover:underline">
                      {org.name}
                    </Link>
                    <div className="text-xs text-slate-500">{org.email}</div>
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${org.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>
                      {org.deleted_at ? 'trashed' : org.status}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-xs">{Number(org.wallet_balance).toLocaleString()} cr</td>
                  <td className="p-3">{org.agents_count ?? 0}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      {org.sms_enabled && <span className="px-1.5 py-0.5 text-[10px] bg-blue-50 text-blue-700 rounded">SMS</span>}
                      {org.call_transfer_enabled && <span className="px-1.5 py-0.5 text-[10px] bg-purple-50 text-purple-700 rounded">Transfer</span>}
                      {org.caller_memory_enabled && <span className="px-1.5 py-0.5 text-[10px] bg-teal-50 text-teal-700 rounded">Memory</span>}
                    </div>
                  </td>
                  <td className="p-3 text-right space-x-1">
                    {canEdit && !org.deleted_at && (
                      <>
                        <button onClick={() => openEdit(org)} title="Edit" className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"><Edit2 className="w-4 h-4" /></button>
                        <button onClick={() => toggleStatus(org)} title="Toggle Status" className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"><Power className="w-4 h-4" /></button>
                      </>
                    )}
                    {canDelete && !org.deleted_at && (
                      <button onClick={() => softDelete(org)} title="Soft Delete" className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    )}
                    {canDelete && org.deleted_at && (
                      <button onClick={() => restoreOrg(org)} title="Restore" className="p-1.5 rounded hover:bg-emerald-50 text-emerald-600 cursor-pointer"><RotateCcw className="w-4 h-4" /></button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {res && res.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>Page {res.current_page} of {res.last_page} ({res.total} total)</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded border bg-white disabled:opacity-40 cursor-pointer">Prev</button>
            <button disabled={page >= res.last_page} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded border bg-white disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={saveOrg} className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold">{editing ? 'Edit Organization' : 'New Organization'}</h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Name</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Max Concurrent Calls</label>
                <input type="number" min={1} max={50} value={form.max_concurrent_calls} onChange={(e) => setForm({ ...form, max_concurrent_calls: Number(e.target.value) })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
            </div>
            <div className="space-y-2 pt-1 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.sms_enabled} onChange={(e) => setForm({ ...form, sms_enabled: e.target.checked })} /> SMS Enabled</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.call_transfer_enabled} onChange={(e) => setForm({ ...form, call_transfer_enabled: e.target.checked })} /> Call Transfer Enabled</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.caller_memory_enabled} onChange={(e) => setForm({ ...form, caller_memory_enabled: e.target.checked })} /> Caller Memory Enabled</label>
            </div>
            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
