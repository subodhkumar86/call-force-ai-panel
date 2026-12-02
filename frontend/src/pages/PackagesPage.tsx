import { useEffect, useState, type FormEvent } from 'react';
import { Plus, CreditCard, KeyRound, CheckCircle2, Edit2, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { Organization, PackageItem, PackagePurchase, PaginatedResponse } from '../types';

export function PackagesPage() {
  const { hasRole } = useAuth();
  const isSuperAdmin = hasRole('super_admin');
  const canPay = hasRole('super_admin', 'finance');

  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [purchases, setPurchases] = useState<PaginatedResponse<PackagePurchase> | null>(null);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [gateway, setGateway] = useState<any>(null);

  const [pkgModal, setPkgModal] = useState(false);
  const [editingPkg, setEditingPkg] = useState<PackageItem | null>(null);
  const [pkgForm, setPkgForm] = useState({ name: '', description: '', price_cents: 4900, credits: 1000, status: 'active' });

  const [buyOrgId, setBuyOrgId] = useState('');
  const [buyPkgId, setBuyPkgId] = useState('');
  const [checkoutMessage, setCheckoutMessage] = useState('');

  const [gwForm, setGwForm] = useState({ mode: 'test', publishable_key: '', secret_key: '', webhook_secret: '' });

  const loadAll = async () => {
    const [pkgRes, purRes] = await Promise.all([
      api.get('/packages'),
      api.get('/packages/purchases'),
    ]);
    setPackages(pkgRes.data.packages);
    setPurchases(purRes.data);
    if (pkgRes.data.packages.length && !buyPkgId) {
      setBuyPkgId(String(pkgRes.data.packages[0].id));
    }
    if (canPay) {
      const [orgRes, gwRes] = await Promise.all([
        api.get('/organizations', { params: { per_page: 100, status: 'active' } }),
        api.get('/payments/gateway'),
      ]);
      setOrgs(orgRes.data.data);
      if (orgRes.data.data.length && !buyOrgId) setBuyOrgId(String(orgRes.data.data[0].id));
      setGateway(gwRes.data.gateway);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const savePackage = async (e: FormEvent) => {
    e.preventDefault();
    if (editingPkg) {
      await api.put(`/packages/${editingPkg.id}`, pkgForm);
    } else {
      await api.post('/packages', pkgForm);
    }
    setPkgModal(false);
    loadAll();
  };

  const deletePkg = async (p: PackageItem) => {
    if (!confirm(`Delete or deactivate "${p.name}"?`)) return;
    await api.delete(`/packages/${p.id}`);
    loadAll();
  };

  const startCheckout = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutMessage('');
    const { data } = await api.post('/payments/checkout', {
      organization_id: Number(buyOrgId),
      package_id: Number(buyPkgId),
    });
    if (data.simulated) {
      setCheckoutMessage(`Created test checkout session ${data.purchase.stripe_session_id}. Click "Simulate Webhook" on the pending purchase below to credit the wallet.`);
    } else {
      window.open(data.checkout_url, '_blank');
    }
    loadAll();
  };

  const simulateWebhook = async (purchaseId: number) => {
    const { data } = await api.post(`/payments/purchases/${purchaseId}/simulate-webhook`);
    setCheckoutMessage(`Webhook processed: ${data.status} (Event ${data.event_id})`);
    loadAll();
  };

  const saveGateway = async (e: FormEvent) => {
    e.preventDefault();
    const { data } = await api.put('/payments/gateway', gwForm);
    setGateway(data.gateway);
    setGwForm({ mode: data.gateway.mode, publishable_key: '', secret_key: '', webhook_secret: '' });
    alert('Encrypted Stripe keys updated.');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Packages & Stripe Billing</h1>
          <p className="text-sm text-slate-500">Credit packages, Stripe test-mode checkout, and encrypted gateway keys</p>
        </div>
        {isSuperAdmin && (
          <button
            onClick={() => { setEditingPkg(null); setPkgForm({ name: '', description: '', price_cents: 4900, credits: 1000, status: 'active' }); setPkgModal(true); }}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Package
          </button>
        )}
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {packages.map((p) => (
          <div key={p.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{p.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${p.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>{p.status}</span>
              </div>
              <div className="text-2xl font-bold text-indigo-600 mt-2">${(p.price_cents / 100).toFixed(2)}</div>
              <div className="text-xs font-medium text-slate-600">{p.credits.toLocaleString()} credits</div>
              <p className="text-xs text-slate-500 mt-2">{p.description}</p>
            </div>
            {isSuperAdmin && (
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button onClick={() => { setEditingPkg(p); setPkgForm({ name: p.name, description: p.description || '', price_cents: p.price_cents, credits: p.credits, status: p.status }); setPkgModal(true); }} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"><Edit2 className="w-4 h-4" /></button>
                <button onClick={() => deletePkg(p)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Buy Package via Stripe Checkout */}
      {canPay && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2"><CreditCard className="w-4 h-4 text-indigo-600" /> Purchase Package for Organization (Stripe Test Mode)</h2>
          <form onSubmit={startCheckout} className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">Organization</label>
              <select value={buyOrgId} onChange={(e) => setBuyOrgId(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
                {orgs.map((o) => <option key={o.id} value={o.id}>{o.name} ({Number(o.wallet_balance).toLocaleString()} cr)</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">Package</label>
              <select value={buyPkgId} onChange={(e) => setBuyPkgId(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm">
                {packages.filter((p) => p.status === 'active').map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — ${(p.price_cents / 100).toFixed(2)} ({p.credits} cr)</option>
                ))}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg cursor-pointer">Create Stripe Checkout</button>
          </form>
          {checkoutMessage && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{checkoutMessage}</span>
            </div>
          )}
        </div>
      )}

      {/* Purchase History */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-5 py-3.5 border-b font-semibold text-slate-900">Purchase History</div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Organization</th>
              <th className="p-3">Package</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Credits</th>
              <th className="p-3">Status</th>
              <th className="p-3">Stripe Session</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchases?.data.map((pur) => (
              <tr key={pur.id}>
                <td className="p-3 font-medium">{pur.organization?.name}</td>
                <td className="p-3">{pur.package?.name}</td>
                <td className="p-3">${(pur.amount_cents / 100).toFixed(2)}</td>
                <td className="p-3">{pur.credits_granted.toLocaleString()}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${pur.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{pur.status}</span>
                </td>
                <td className="p-3 font-mono text-xs">{pur.stripe_session_id}</td>
                <td className="p-3 text-right">
                  {canPay && pur.status === 'pending' && (
                    <button onClick={() => simulateWebhook(pur.id)} className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-xs font-medium cursor-pointer">
                      Simulate Webhook
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Encrypted Gateway Keys */}
      {canPay && gateway && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><KeyRound className="w-4 h-4 text-amber-600" /> Stripe Gateway Configuration (Encrypted at Rest)</h2>
            <span className="text-xs px-2 py-0.5 rounded bg-slate-100 uppercase font-semibold">{gateway.mode} mode</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono bg-slate-50 p-3 rounded-lg">
            <div><span className="text-slate-500 block">Publishable Key</span>{gateway.publishable_key_masked || 'Not set'}</div>
            <div><span className="text-slate-500 block">Secret Key</span>{gateway.secret_key_masked || 'Not set'}</div>
            <div><span className="text-slate-500 block">Webhook Secret</span>{gateway.webhook_secret_masked || 'Not set'}</div>
          </div>
          {isSuperAdmin && (
            <form onSubmit={saveGateway} className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
              <input placeholder="New pk_test_..." value={gwForm.publishable_key} onChange={(e) => setGwForm({ ...gwForm, publishable_key: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              <input type="password" placeholder="New sk_test_..." value={gwForm.secret_key} onChange={(e) => setGwForm({ ...gwForm, secret_key: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              <input type="password" placeholder="New whsec_..." value={gwForm.webhook_secret} onChange={(e) => setGwForm({ ...gwForm, webhook_secret: e.target.value })} className="px-3 py-2 border rounded-lg text-sm" />
              <button type="submit" className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg cursor-pointer">Update Keys</button>
            </form>
          )}
        </div>
      )}

      {pkgModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={savePackage} className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-lg font-bold">{editingPkg ? 'Edit Package' : 'New Package'}</h2>
            <input required placeholder="Package Name" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            <textarea placeholder="Description" value={pkgForm.description} onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-600">Price (cents)</label>
                <input type="number" min={100} required value={pkgForm.price_cents} onChange={(e) => setPkgForm({ ...pkgForm, price_cents: Number(e.target.value) })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="text-xs text-slate-600">Credits</label>
                <input type="number" min={1} required value={pkgForm.credits} onChange={(e) => setPkgForm({ ...pkgForm, credits: Number(e.target.value) })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
            </div>
            <select value={pkgForm.status} onChange={(e) => setPkgForm({ ...pkgForm, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPkgModal(false)} className="px-4 py-2 text-sm border rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-indigo-600 text-white rounded-lg cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
