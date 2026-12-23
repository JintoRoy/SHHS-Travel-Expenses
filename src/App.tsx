import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import Login from './components/Login';

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => setSession(session)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  async function logout() {
    await supabase.auth.signOut();
  }

  if (loading) {
    return <div className="p-8 text-center">Loading...</div>;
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
