import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PhoneCall, Lock, ShieldAlert, Sparkles, CheckCircle2 } from 'lucide-react';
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
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-950">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <PhoneCall className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight">Call Force AI</div>
            <div className="text-xs text-indigo-300">Operations & Finance Console</div>
          </div>
        </div>

        <div className="space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/25 text-indigo-200 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Internal Staff Control Plane
          </div>
          <h2 className="text-3xl font-bold leading-tight">
            Manage organizations, AI voice agents, Stripe billing, and outbound campaigns.
          </h2>
          <ul className="space-y-3 text-sm text-slate-300">
            <li className="flex items-center gap-2.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Role-based API access (Super Admin, Finance, Support)</li>
            <li className="flex items-center gap-2.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Idempotent Stripe webhooks & encrypted gateway keys</li>
            <li className="flex items-center gap-2.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Queued outbound dialer with E.164 validation & concurrency caps</li>
          </ul>
        </div>

        <div className="text-xs text-slate-400">Call Force AI • Test Environment</div>
      </div>

      {/* Right Login Card */}
      <div className="flex items-center justify-center p-6 bg-slate-50">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Sign in to Staff Panel</h1>
            <p className="text-sm text-slate-500 mt-1">Use your staff credentials or pick a demo role below</p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!challengeToken ? (
              <>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Staff Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">2FA Verification Code</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tracking-widest text-center font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {submitting ? 'Signing in...' : challengeToken ? 'Verify 2FA Code' : 'Sign In'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200">
            <div className="text-xs font-medium text-slate-500 mb-2.5">Quick-Fill Demo Staff (Password: <span className="font-mono">Password123!</span>)</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => quickFill('superadmin@callforce.local')}
                className={`px-2.5 py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                  email === 'superadmin@callforce.local'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Super Admin
              </button>
              <button
                type="button"
                onClick={() => quickFill('finance@callforce.local')}
                className={`px-2.5 py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                  email === 'finance@callforce.local'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Finance
              </button>
              <button
                type="button"
                onClick={() => quickFill('support@callforce.local')}
                className={`px-2.5 py-2 text-xs font-semibold rounded-xl border transition cursor-pointer ${
                  email === 'support@callforce.local'
                    ? 'border-amber-600 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Support
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
