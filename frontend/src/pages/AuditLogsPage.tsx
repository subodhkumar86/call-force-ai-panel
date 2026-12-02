import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function AuditLogsPage() {
  const { user, refreshUser } = useAuth();
  const [logs, setLogs] = useState<any[]>([]);
  const [setupData, setSetupData] = useState<{ secret: string; otpauth_uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/audit-logs').then((r) => setLogs(r.data.data));
  }, []);

  const start2faSetup = async () => {
    const { data } = await api.post('/auth/2fa/setup');
    setSetupData(data);
    setMsg('');
  };

  const enable2fa = async () => {
    await api.post('/auth/2fa/enable', { code });
    setSetupData(null);
    setCode('');
    setMsg('Two-factor authentication enabled!');
    await refreshUser();
  };

  const disable2fa = async () => {
    await api.post('/auth/2fa/disable');
    setMsg('Two-factor authentication disabled.');
    await refreshUser();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Audit Logs & Admin 2FA</h1>
        <p className="text-sm text-slate-500">Security trail of staff actions and TOTP two-factor authentication</p>
      </div>

      <div className="bg-white rounded-xl border p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <ShieldCheck className="w-5 h-5 text-indigo-600" />
            Admin Two-Factor Authentication (TOTP)
          </div>
          {user?.two_factor_enabled ? (
            <button onClick={disable2fa} className="px-3 py-1.5 text-xs bg-rose-50 text-rose-700 border border-rose-200 rounded-lg cursor-pointer">Disable 2FA</button>
          ) : (
            <button onClick={start2faSetup} className="px-3 py-1.5 text-xs bg-indigo-600 text-white rounded-lg cursor-pointer">Enable 2FA</button>
          )}
        </div>
        {msg && <div className="text-xs text-emerald-700 font-medium">{msg}</div>}
        {setupData && (
          <div className="p-4 bg-slate-50 rounded-lg space-y-2 text-xs">
            <div>Add this TOTP Secret to Google Authenticator / 1Password: <span className="font-mono font-bold">{setupData.secret}</span></div>
            <div className="flex gap-2 items-center pt-1">
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter 6-digit code" className="px-3 py-1.5 border rounded bg-white font-mono" />
              <button onClick={enable2fa} className="px-3 py-1.5 bg-emerald-600 text-white rounded cursor-pointer">Verify & Activate</button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
            <tr>
              <th className="p-3">Action</th>
              <th className="p-3">Staff User</th>
              <th className="p-3">Target</th>
              <th className="p-3">IP</th>
              <th className="p-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3 font-mono text-xs font-semibold text-indigo-700">{l.action}</td>
                <td className="p-3">{l.user ? `${l.user.name} (${l.user.role})` : 'System'}</td>
                <td className="p-3 text-xs text-slate-600">{l.auditable_type ? `${l.auditable_type} #${l.auditable_id}` : '—'}</td>
                <td className="p-3 font-mono text-xs text-slate-500">{l.ip_address || '—'}</td>
                <td className="p-3 text-xs text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
