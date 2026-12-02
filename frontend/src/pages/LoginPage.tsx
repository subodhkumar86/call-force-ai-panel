import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PhoneCall, Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login, verify2fa } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('superadmin@callforce.local');
  const [password, setPassword] = useState('Password123!');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (challengeToken) {
        await verify2fa(challengeToken, code);
        navigate('/');
      } else {
        const res = await login(email, password);
        if (res.requires2fa && res.challengeToken) {
          setChallengeToken(res.challengeToken);
        } else {
          navigate('/');
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (roleEmail: string) => {
    setEmail(roleEmail);
    setPassword('Password123!');
    setChallengeToken(null);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 flex items-center justify-center">
            <PhoneCall className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Call Force AI</h1>
            <p className="text-sm text-slate-500">Super-Admin Staff Portal</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!challengeToken ? (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Staff Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">2FA Verification Code</label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm tracking-widest text-center font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium rounded-lg text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {submitting ? 'Signing in...' : challengeToken ? 'Verify 2FA Code' : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200">
          <div className="text-xs font-medium text-slate-500 mb-2">Demo Staff Logins (Password: Password123!)</div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => quickFill('superadmin@callforce.local')}
              className="px-2 py-1.5 text-xs font-medium rounded border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            >
              Super Admin
            </button>
            <button
              type="button"
              onClick={() => quickFill('finance@callforce.local')}
              className="px-2 py-1.5 text-xs font-medium rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              Finance
            </button>
            <button
              type="button"
              onClick={() => quickFill('support@callforce.local')}
              className="px-2 py-1.5 text-xs font-medium rounded border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
            >
              Support
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
