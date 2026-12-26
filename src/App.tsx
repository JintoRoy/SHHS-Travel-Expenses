
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import Login from './components/Login';
import {
  Wallet, Users, GraduationCap, IndianRupee, LogOut,
  RefreshCw, Bus, AlertCircle, CalendarDays, LockKeyhole
} from 'lucide-react';

type Month = {
  id: number;
  month_name: string;
  month_order: number;
  has_original_data: boolean;
};

type Staff = {
  id: number;
  serial_no: number | null;
  staff_name: string;
  total_amount: number | string;
  above_2500: number | string | null;
};

type StudentExpense = {
  id: number;
  student_id: number;
  amount: number | string | null;
  source_value: string | null;
};

type Student = {
  id: number;
  serial_no: number | null;
  student_name: string;
  class_div: string | null;
  place_to_travel: string | null;
  route_id: number | null;
  original_route_label: string | null;
};

type Route = { id: number; route_name: string };

type Mode = {
  id: number;
  staff_expense_id: number;
  mode_name: string;
  amount: number | string | null;
};

const amount = (v: number | string | null | undefined) =>
  Number(v ?? 0) || 0;

const money = (v: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(v);

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [months, setMonths] = useState<Month[]>([]);
  const [monthId, setMonthId] = useState<number | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [studentExpenses, setStudentExpenses] = useState<StudentExpense[]>([]);
  const [studentDetails, setStudentDetails] = useState<Student[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [modes, setModes] = useState<Mode[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, current) => {
      setSession(current);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);
      setAuthLoading(false);
    });

    supabase.auth.getSession().then(({ data: result, error: e }) => {
      if (e) setError(e.message);
      setSession(result.session);
      setAuthLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session && !recovery) loadMonths();
  }, [session, recovery]);

  useEffect(() => {
    if (session && !recovery && monthId !== null) loadMonth(monthId);
  }, [session, recovery, monthId]);

  async function loadMonths() {
    setError('');
    const { data, error: e } = await supabase
      .from('expense_months')
      .select('id, month_name, month_order, has_original_data')
      .order('month_order');

    if (e) {
      setError(e.message);
      return;
    }

    const list = (data ?? []) as Month[];
    setMonths(list);
    if (list.length) setMonthId((old) => old ?? list[0].id);
  }

  async function loadMonth(id: number) {
    setLoading(true);
    setError('');

    try {
      const [staffResult, studentResult, routeResult] = await Promise.all([
        supabase.from('staff_monthly_expenses')
          .select('id, serial_no, staff_name, total_amount, above_2500')
          .eq('month_id', id).order('serial_no'),
        supabase.from('student_monthly_expenses')
          .select('id, student_id, amount, source_value')
          .eq('month_id', id),
        supabase.from('student_routes').select('id, route_name')
      ]);

      if (staffResult.error) throw staffResult.error;
      if (studentResult.error) throw studentResult.error;
      if (routeResult.error) throw routeResult.error;

      const staffRows = (staffResult.data ?? []) as Staff[];
      const studentRows = (studentResult.data ?? []) as StudentExpense[];
      setStaff(staffRows);
      setStudentExpenses(studentRows);
      setRoutes((routeResult.data ?? []) as Route[]);

      const studentIds = [...new Set(studentRows.map(x => x.student_id))];

      if (studentIds.length) {
        const { data, error: e } = await supabase.from('students')
          .select('id, serial_no, student_name, class_div, place_to_travel, route_id, original_route_label')
          .in('id', studentIds);
        if (e) throw e;
        setStudentDetails((data ?? []) as Student[]);
      } else {
        setStudentDetails([]);
      }

      const staffIds = staffRows.map(x => x.id);
      if (staffIds.length) {
        const { data, error: e } = await supabase.from('staff_expense_modes')
          .select('id, staff_expense_id, mode_name, amount')
          .in('staff_expense_id', staffIds);
        if (e) throw e;
        setModes((data ?? []) as Mode[]);
      } else {
        setModes([]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load data.');
      setStaff([]);
      setStudentExpenses([]);
      setStudentDetails([]);
      setModes([]);
    } finally {
      setLoading(false);
    }
  }

  async function updatePassword() {
    setPasswordMessage('');
    if (newPassword.length < 6) {
      setPasswordMessage('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    const { error: e } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);

    if (e) {
      setPasswordMessage(e.message);
    } else {
      setPasswordMessage('Password updated successfully.');
      setNewPassword('');
      setConfirmPassword('');
      setRecovery(false);
    }
  }

  const currentMonth = months.find(x => x.id === monthId);
  const staffTotal = useMemo(
    () => staff.reduce((s, x) => s + amount(x.total_amount), 0), [staff]
  );
  const aboveTotal = useMemo(
    () => staff.reduce((s, x) => s + amount(x.above_2500), 0), [staff]
  );
  const studentTotal = useMemo(
    () => studentExpenses.reduce((s, x) => s + amount(x.amount), 0),
    [studentExpenses]
  );

  const routeSummary = useMemo(() => {
    const result: Record<string, { count: number; total: number }> = {};
    studentExpenses.forEach(expense => {
      const student = studentDetails.find(x => x.id === expense.student_id);
      const route = routes.find(x => x.id === student?.route_id);
      const name = route?.route_name ||
        student?.original_route_label ||
        student?.place_to_travel || 'Route not specified';

      if (!result[name]) result[name] = { count: 0, total: 0 };
      result[name].count += 1;
      result[name].total += amount(expense.amount);
    });
    return Object.entries(result);
  }, [studentExpenses, studentDetails, routes]);

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center">
      <RefreshCw className="animate-spin" />
    </div>;
  }

  if (!session) return <Login />;

  if (recovery) {
    return <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow p-6 w-full max-w-md">
        <LockKeyhole size={34} className="text-blue-600 mb-4" />
        <h1 className="text-2xl font-bold mb-4">Set New Password</h1>
        <input type="password" value={newPassword}
          onChange={e => setNewPassword(e.target.value)}
          placeholder="New password" className="w-full border rounded-lg p-3 mb-3" />
        <input type="password" value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          placeholder="Confirm password" className="w-full border rounded-lg p-3 mb-3" />
        {passwordMessage && <p className="text-sm text-blue-700 mb-3">{passwordMessage}</p>}
        <button onClick={updatePassword} disabled={savingPassword}
          className="w-full bg-blue-600 text-white rounded-lg p-3">
          {savingPassword ? 'Updating...' : 'Update Password'}
        </button>
      </div>
    </div>;
  }

  return <div className="min-h-screen bg-slate-100 text-slate-800">
    <header className="bg-slate-900 text-white p-4">
      <div className="max-w-7xl mx-auto flex justify-between items-center gap-3">
        <div>
          <h1 className="text-xl font-bold">SACRED HEART HS</h1>
          <p className="text-sm text-slate-300">Angadikadavu · Travel Expenses</p>
        </div>
        <button onClick={() => supabase.auth.signOut()}
          className="flex items-center gap-2 bg-slate-700 px-3 py-2 rounded-lg">
          <LogOut size={17} /> Sign out
        </button>
      </div>
    </header>

    <main className="max-w-7xl mx-auto p-4 md:p-6">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
        <div>
          <h2 className="text-xl font-bold">Expense Dashboard</h2>
          <p className="text-sm text-slate-500">Monthly travel expense summary</p>
        </div>
        <div className="flex items-center gap-2">
          <CalendarDays size={19} className="text-blue-600" />
          <select value={monthId ?? ''} onChange={e => setMonthId(Number(e.target.value))}
            className="bg-white border rounded-lg p-2">
            {months.map(m => <option key={m.id} value={m.id}>{m.month_name}</option>)}
          </select>
          <button onClick={() => monthId !== null && loadMonth(monthId)}
            className="bg-white border rounded-lg p-2"><RefreshCw size={18} /></button>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 mb-4">
        <AlertCircle className="inline mr-2" size={18} />{error}
      </div>}

      {currentMonth && !currentMonth.has_original_data &&
        <div className="bg-amber-50 text-amber-800 border border-amber-200 rounded-lg p-4 mb-5">
          <strong>Staff data not entered</strong>
          <p className="text-sm">{currentMonth.month_name} staff expense data has not been entered. It is not treated as zero.</p>
        </div>}

      {loading && <p className="text-blue-700 mb-3"><RefreshCw className="inline animate-spin mr-2" size={16} />Loading...</p>}

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <Kpi title="Staff Expenses" value={currentMonth && !currentMonth.has_original_data ? 'Not entered' : money(staffTotal)} icon={<Users />} color="blue" />
        <Kpi title="Staff Above ₹2,500" value={currentMonth && !currentMonth.has_original_data ? 'Not entered' : money(aboveTotal)} icon={<Wallet />} color="purple" />
        <Kpi title="Student Expenses" value={money(studentTotal)} icon={<GraduationCap />} color="green" />
        <Kpi title="Combined Total" value={currentMonth && !currentMonth.has_original_data ? 'Partial total' : money(staffTotal + studentTotal)} icon={<IndianRupee />} color="orange" />
      </section>

      <section className="bg-white rounded-xl shadow-sm border mb-6 overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-bold text-lg">Staff Expenses</h3>
          <p className="text-sm text-slate-500">{staff.length} records</p>
        </div>
        {!staff.length ? <p className="p-6 text-center text-slate-500">No staff records for this month.</p> :
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="bg-slate-50"><tr>
              <th className="p-3 text-left">Sl No.</th><th className="p-3 text-left">Staff Name</th>
              <th className="p-3 text-right">Total</th><th className="p-3 text-right">Above ₹2,500</th>
              <th className="p-3 text-left">Travel Modes</th>
            </tr></thead>
            <tbody>{staff.map(s => <tr key={s.id} className="border-t">
              <td className="p-3">{s.serial_no ?? '—'}</td>
              <td className="p-3 font-medium">{s.staff_name}</td>
              <td className="p-3 text-right">{money(amount(s.total_amount))}</td>
              <td className="p-3 text-right">{money(amount(s.above_2500))}</td>
              <td className="p-3">{modes.filter(m => m.staff_expense_id === s.id).map(m =>
                <div key={m.id}>{m.mode_name}: {money(amount(m.amount))}</div>)}</td>
            </tr>)}</tbody>
          </table></div>}
      </section>

      <section className="bg-white rounded-xl shadow-sm border mb-6 overflow-hidden">
        <div className="p-4 border-b">
          <h3 className="font-bold text-lg">Student Expenses</h3>
          <p className="text-sm text-slate-500">{studentExpenses.length} records</p>
        </div>
        {!studentExpenses.length ? <p className="p-6 text-center text-slate-500">No student records.</p> :
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead className="bg-slate-50"><tr>
              <th className="p-3 text-left">Sl No.</th><th className="p-3 text-left">Student Name</th>
              <th className="p-3 text-left">Class</th><th className="p-3 text-left">Route</th>
              <th className="p-3 text-right">Amount</th>
            </tr></thead>
            <tbody>{studentExpenses.map(exp => {
              const s = studentDetails.find(x => x.id === exp.student_id);
              const r = routes.find(x => x.id === s?.route_id);
              return <tr key={exp.id} className="border-t">
                <td className="p-3">{s?.serial_no ?? '—'}</td>
                <td className="p-3 font-medium">{s?.student_name ?? 'Unknown student'}</td>
                <td className="p-3">{s?.class_div ?? '—'}</td>
                <td className="p-3">{r?.route_name || s?.original_route_label || s?.place_to_travel || '—'}</td>
                <td className="p-3 text-right">{exp.amount === null ? exp.source_value || '—' : money(amount(exp.amount))}</td>
              </tr>;
            })}</tbody>
          </table></div>}
      </section>

      <section className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-4 border-b flex items-center gap-2">
          <Bus className="text-blue-600" />
          <div><h3 className="font-bold text-lg">Route Summary</h3>
            <p className="text-sm text-slate-500">Student count and expenses by route</p></div>
        </div>
        {routeSummary.map(([name, info]) => <div key={name}
          className="p-4 border-b flex justify-between items-center gap-3">
          <div><p className="font-semibold">{name}</p><p className="text-sm text-slate-500">{info.count} records</p></div>
          <strong className="text-blue-700">{money(info.total)}</strong>
        </div>)}
        {!routeSummary.length && <p className="p-6 text-center text-slate-500">No route data.</p>}
      </section>

      <footer className="text-center text-xs text-slate-400 py-6">
        SACRED HEART HS · Angadikadavu · Travel Expenses
      </footer>
    </main>
  </div>;
}

function Kpi({ title, value, icon, color }: {
  title: string; value: string; icon: ReactNode; color: string;
}) {
  const styles: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700',
    purple: 'bg-purple-50 text-purple-700',
    green: 'bg-green-50 text-green-700',
    orange: 'bg-orange-50 text-orange-700'
  };

  return <div className="bg-white rounded-xl border shadow-sm p-4">
    <div className="flex justify-between items-center mb-3">
      <p className="text-sm text-slate-500">{title}</p>
      <span className={`p-2 rounded-lg ${styles[color]}`}>{icon}</span>
    </div>
    <p className="text-xl font-bold">{value}</p>
  </div>;
}
