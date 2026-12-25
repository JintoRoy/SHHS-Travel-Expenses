
import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import Login from './components/Login';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } =
      supabase.auth.onAuthStateChange((event, session) => {
        setSession(session);

        if (event === 'PASSWORD_RECOVERY') {
          setRecoveryMode(true);
          setError('');
          setSuccess('');
        }
      });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function logout() {
    await supabase.auth.signOut();
    setRecoveryMode(false);
  }

  async function updatePassword(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSaving(true);

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccess('Password updated successfully!');
    setNewPassword('');
    setConfirmPassword('');
    setRecoveryMode(false);
  }

  if (loading) {
    return <div className="p-8 text-center">Loading...</div>;
  }

  if (recoveryMode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <form
          onSubmit={updatePassword}
          className="w-full max-w-md rounded-2xl bg-white p-6 shadow"
        >
          <h1 className="text-2xl font-bold text-slate-800">
            Set a New Password
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            Create a new password for your SHHS Travel Expenses account.
          </p>

          <label className="mt-6 block text-sm font-medium">
            New Password
          </label>
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="mt-2 w-full rounded-lg border p-3"
            minLength={8}
            required
          />

          <label className="mt-4 block text-sm font-medium">
            Confirm New Password
          </label>
          <input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="mt-2 w-full rounded-lg border p-3"
            minLength={8}
            required
          />

          {error && (
            <p className="mt-4 text-sm text-red-600">{error}</p>
          )}

          {success && (
            <p className="mt-4 text-sm text-green-700">{success}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="mt-6 w-full rounded-lg bg-blue-600 p-3 font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    );
  }

  if (!session) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto max-w-5xl rounded-2xl bg-white p-6 shadow">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              SHHS Travel Expenses
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Sacred Heart HS, Angadikadavu
            </p>
          </div>

          <button
            onClick={logout}
            className="rounded-lg bg-red-600 px-4 py-2 text-white"
          >
            Logout
          </button>
        </div>

        <div className="mt-8 rounded-xl bg-blue-50 p-5">
          <h2 className="text-lg font-semibold">Welcome</h2>
          <p className="mt-2 text-slate-600">
            Login successful: {session.user.email}
          </p>
        </div>
      </div>
    </div>
  );
}
