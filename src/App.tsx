import AdminPanel from './components/AdminPanel';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import Login from './components/Login';
import {
  Wallet, Users, GraduationCap, IndianRupee, LogOut,
  RefreshCw, Bus, AlertCircle, CalendarDays, LockKeyhole, Settings, Printer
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
  payment_mode: string | null;
};

type StaffReportRow = Staff & { month_id: number };
type StaffReportMode = Mode;

type StudentExpense = {
  id: number;
  student_id: number;
  month_id?: number;
  amount: number | string | null;
  source_value: string | null;
  payment_mode: string | null;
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
  const [adminOpen, setAdminOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [studentReportRows, setStudentReportRows] = useState<StudentExpense[]>([]);
  const [studentReportLoading, setStudentReportLoading] = useState(false);
  const [studentReportError, setStudentReportError] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<Staff | null>(null);
  const [staffReportRows, setStaffReportRows] = useState<StaffReportRow[]>([]);
  const [staffReportModes, setStaffReportModes] = useState<StaffReportMode[]>([]);
  const [staffReportLoading, setStaffReportLoading] = useState(false);
  const [staffReportError, setStaffReportError] = useState('');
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
    if (list.length) setMonthId(old => old ?? list[0].id);
  }

  async function loadMonth(id: number) {
    setLoading(true);
    setError('');

    try {
      const [staffResult, studentResult, routeResult] = await Promise.all([
        supabase.from('staff_monthly_expenses')
          .select('id, serial_no, staff_name, total_amount, above_2500, payment_mode')
          .eq('month_id', id).order('serial_no'),
        supabase.from('student_monthly_expenses')
          .select('id, student_id, amount, source_value, payment_mode')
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

  async function openStudentReport(student: Student | undefined) {
    if (!student) return;

    setSelectedStudent(student);
    setStudentReportRows([]);
    setStudentReportError('');
    setStudentReportLoading(true);

    const { data, error: reportError } = await supabase
      .from('student_monthly_expenses')
      .select('id, student_id, month_id, amount, source_value, payment_mode')
      .eq('student_id', student.id);

    if (reportError) {
      setStudentReportError(reportError.message);
    } else {
      setStudentReportRows((data ?? []) as StudentExpense[]);
    }

    setStudentReportLoading(false);
  }

  async function openStaffReport(person: Staff) {
    setSelectedStaff(person);
    setStaffReportRows([]);
    setStaffReportModes([]);
    setStaffReportError('');
    setStaffReportLoading(true);

    try {
      const { data, error: reportError } = await supabase
        .from('staff_monthly_expenses')
        .select('id, month_id, serial_no, staff_name, total_amount, above_2500, payment_mode')
        .eq('staff_name', person.staff_name);

      if (reportError) throw reportError;

      const rows = (data ?? []) as StaffReportRow[];
      setStaffReportRows(rows);

      const ids = rows.map(row => row.id);
      if (ids.length) {
        const { data: modeData, error: modeError } = await supabase
          .from('staff_expense_modes')
          .select('id, staff_expense_id, mode_name, amount')
          .in('staff_expense_id', ids);
        if (modeError) throw modeError;
        setStaffReportModes((modeData ?? []) as StaffReportMode[]);
      }
    } catch (e) {
      setStaffReportError(e instanceof Error ? e.message : 'Unable to load teacher report.');
    } finally {
      setStaffReportLoading(false);
    }
  }

  function downloadReportPdf() {
    window.print();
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
    const { error: e } = await supabase.auth.updateUser({
      password: newPassword
    });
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
    () => staff.reduce((s, x) => s + amount(x.total_amount), 0),
    [staff]
  );

  const aboveTotal = useMemo(
    () => staff.reduce((s, x) => s + amount(x.above_2500), 0),
    [staff]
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
        student?.place_to_travel ||
        'Route not specified';

      if (!result[name]) result[name] = { count: 0, total: 0 };
      result[name].count += 1;
      result[name].total += amount(expense.amount);
    });

    return Object.entries(result);
  }, [studentExpenses, studentDetails, routes]);

  function getStudent(expense: StudentExpense) {
    return studentDetails.find(x => x.id === expense.student_id);
  }

  function getRoute(student: Student | undefined) {
    const route = routes.find(x => x.id === student?.route_id);
    return route?.route_name ||
      student?.original_route_label ||
      student?.place_to_travel ||
      '—';
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <RefreshCw className="animate-spin" />
      </div>
    );
  }

  if (!session) return <Login />;

  if (recovery) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow p-6 w-full max-w-md">
          <LockKeyhole size={34} className="text-blue-600 mb-4" />
          <h1 className="text-2xl font-bold mb-4">Set New Password</h1>

          <input
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="New password"
            className="w-full border rounded-lg p-3 mb-3"
          />

          <input
            type="password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Confirm password"
            className="w-full border rounded-lg p-3 mb-3"
          />

          {passwordMessage && (
            <p className="text-sm text-blue-700 mb-3">{passwordMessage}</p>
          )}

          <button
            onClick={updatePassword}
            disabled={savingPassword}
            className="w-full bg-blue-600 text-white rounded-lg p-3"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="bg-slate-900 text-white p-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center gap-3">
          <div>
            <h1 className="text-xl font-bold">SACRED HEART HS</h1>
            <p className="text-sm text-slate-300">
              Angadikadavu · Travel Expenses
            </p>
          </div>

          <button
            onClick={() => supabase.auth.signOut()}
            className="flex items-center gap-2 bg-slate-700 px-3 py-2 rounded-lg text-sm"
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-3 sm:p-4 md:p-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
          <div>
            <h2 className="text-xl font-bold">Expense Dashboard</h2>
            <p className="text-sm text-slate-500">
              Monthly travel expense summary
            </p>
          </div>
<div className="flex items-center gap-2 w-full sm:w-auto">
          <button
  onClick={() => setAdminOpen(true)}
  className="bg-blue-600 text-white rounded-lg px-3 py-2 flex items-center gap-2 text-sm"
>
  <Settings size={18} />
  Admin
</button>
          <CalendarDays size={19} className="text-blue-600 shrink-0" />
            <select
              value={monthId ?? ''}
              onChange={e => setMonthId(Number(e.target.value))}
              className="bg-white border rounded-lg p-2 flex-1 sm:flex-none"
            >
              {months.map(m => (
                <option key={m.id} value={m.id}>{m.month_name}</option>
              ))}
            </select>

            <button
              onClick={() => monthId !== null && loadMonth(monthId)}
              className="bg-white border rounded-lg p-2"
              aria-label="Refresh"
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 mb-4 text-sm">
            <AlertCircle className="inline mr-2" size={18} />
            {error}
          </div>
        )}

        {currentMonth && !currentMonth.has_original_data && (
          <div className="bg-amber-50 text-amber-800 border border-amber-200 rounded-lg p-4 mb-5">
            <strong>Staff data not entered</strong>
            <p className="text-sm">
              {currentMonth.month_name} staff expense data has not been entered.
              It is not treated as zero.
            </p>
          </div>
        )}

        {loading && (
          <p className="text-blue-700 mb-3 text-sm">
            <RefreshCw className="inline animate-spin mr-2" size={16} />
            Loading...
          </p>
        )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <Kpi
            title="Staff Expenses"
            value={currentMonth && !currentMonth.has_original_data ? 'Not entered' : money(staffTotal)}
            icon={<Users />}
            color="blue"
          />
          <Kpi
            title="Staff Above ₹2,500"
            value={currentMonth && !currentMonth.has_original_data ? 'Not entered' : money(aboveTotal)}
            icon={<Wallet />}
            color="purple"
          />
          <Kpi
            title="Student Expenses"
            value={money(studentTotal)}
            icon={<GraduationCap />}
            color="green"
          />
          <Kpi
            title="Combined Total"
            value={currentMonth && !currentMonth.has_original_data ? 'Partial total' : money(staffTotal + studentTotal)}
            icon={<IndianRupee />}
            color="orange"
          />
        </section>

        {adminOpen && monthId !== null && (
          <AdminPanel
            monthId={monthId}
            hasOriginalData={currentMonth?.has_original_data ?? false}
            onClose={() => setAdminOpen(false)}
          />
        )}

        {selectedStudent && (
          <div className="report-print-overlay fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-5">
            <section className="report-print-area bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl">
              <div className="sticky top-0 bg-white border-b p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-blue-600 font-semibold">Student Travel Report</p>
                  <h2 className="text-xl font-bold break-words">{selectedStudent.student_name}</h2>
                  <p className="text-sm text-slate-500">
                    Class: {selectedStudent.class_div || '—'} · Serial No: {selectedStudent.serial_no ?? '—'}
                  </p>
                </div>
                <div className="report-no-print flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={downloadReportPdf}
                    className="rounded-lg bg-blue-600 text-white px-3 py-2 text-sm flex items-center gap-2"
                  >
                    <Printer size={16} /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4">
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500">Travel Route</p>
                  <p className="font-semibold">{getRoute(selectedStudent)}</p>
                </div>

                {studentReportLoading && (
                  <p className="text-blue-700 text-sm">Loading student report...</p>
                )}
                {studentReportError && (
                  <p className="text-red-700 bg-red-50 rounded-lg p-3 text-sm">{studentReportError}</p>
                )}

                {!studentReportLoading && !studentReportError && (
                  <>
                    <div className="rounded-xl border overflow-hidden">
                      <div className="bg-slate-50 p-3 font-semibold">Month-wise Expenses</div>
                      {months.map(month => {
                        const row = studentReportRows.find(x => x && x.month_id === month.id);
                        return (
                          <div key={month.id} className="flex justify-between items-center gap-3 p-3 border-t text-sm">
                            <span className="font-medium">{month.month_name}</span>
                            <span className="text-right">
                              <span className="block font-semibold">
                                {row
                                  ? row.amount === null
                                    ? row.source_value || '—'
                                    : money(amount(row.amount))
                                  : '—'}
                              </span>
                              {row && <span className="block text-xs text-slate-500">{row.payment_mode || 'Not recorded'}</span>}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="bg-blue-50 rounded-xl p-4 flex justify-between items-center gap-3">
                      <span className="font-semibold text-blue-900">Total Recorded Expense</span>
                      <strong className="text-xl text-blue-800">
                        {money(studentReportRows.reduce((sum, row) => sum + amount(row.amount), 0))}
                      </strong>
                    </div>
                    <p className="text-xs text-slate-500">Only numeric amounts are included in the total. Blank or dash entries are shown as recorded.</p>
                  </>
                )}
              </div>
            </section>
          </div>
        )}

        {selectedStaff && (
          <div className="report-print-overlay fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-5">
            <section className="report-print-area bg-white w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-xl">
              <div className="sticky top-0 bg-white border-b p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-blue-600 font-semibold">Teacher Travel Report</p>
                  <h2 className="text-xl font-bold break-words">{selectedStaff.staff_name}</h2>
                  <p className="text-sm text-slate-500">Monthly travel expenses and travel modes</p>
                </div>
                <div className="report-no-print flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={downloadReportPdf}
                    className="rounded-lg bg-blue-600 text-white px-3 py-2 text-sm flex items-center gap-2"
                  >
                    <Printer size={16} /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStaff(null)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-4">
                {staffReportLoading && <p className="text-blue-700 text-sm">Loading teacher report...</p>}
                {staffReportError && <p className="text-red-700 bg-red-50 rounded-lg p-3 text-sm">{staffReportError}</p>}
                {!staffReportLoading && !staffReportError && (
                  <>
                    <div className="rounded-xl border overflow-hidden">
                      <div className="bg-slate-50 p-3 font-semibold">Month-wise Expenses</div>
                      {months.map(month => {
                        const row = staffReportRows.find(item => item.month_id === month.id);
                        const rowModes = row
                          ? staffReportModes.filter(mode => mode.staff_expense_id === row.id)
                          : [];
                        return (
                          <div key={month.id} className="p-3 border-t">
                            <div className="flex justify-between items-center gap-3">
                              <span className="font-medium">{month.month_name}</span>
                              <strong>{row ? money(amount(row.total_amount)) : '—'}</strong>
                            </div>
                            {row && (
                              <div className="mt-2 text-xs text-slate-500">
                                <span>Above ₹2,500: {money(amount(row.above_2500))}</span>
                                <div>Payment mode: {row.payment_mode || 'Not recorded'}</div>
                                {rowModes.length > 0 && (
                                  <div className="mt-1 space-y-1">
                                    {rowModes.map(mode => (
                                      <div key={mode.id} className="flex justify-between gap-3">
                                        <span>{mode.mode_name}</span>
                                        <span>{money(amount(mode.amount))}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <div className="bg-blue-50 rounded-xl p-4 flex justify-between items-center gap-3">
                      <span className="font-semibold text-blue-900">Total Recorded Expense</span>
                      <strong className="text-xl text-blue-800">
                        {money(staffReportRows.reduce((sum, row) => sum + amount(row.total_amount), 0))}
                      </strong>
                    </div>
                    <div className="bg-purple-50 rounded-xl p-4 flex justify-between items-center gap-3">
                      <span className="font-semibold text-purple-900">Total Above ₹2,500</span>
                      <strong className="text-xl text-purple-800">
                        {money(staffReportRows.reduce((sum, row) => sum + amount(row.above_2500), 0))}
                      </strong>
                    </div>
                    <p className="text-xs text-slate-500">Only numeric amounts are included. Months without a staff record are shown as —.</p>
                  </>
                )}
              </div>
            </section>
          </div>
        )}

        {/* STAFF EXPENSES */}
        <section className="bg-white rounded-xl shadow-sm border mb-6 overflow-hidden">
          <div className="p-4 border-b">
            <h3 className="font-bold text-lg">Staff Expenses</h3>
            <p className="text-sm text-slate-500">{staff.length} records</p>
          </div>

          {!staff.length ? (
            <p className="p-6 text-center text-slate-500">
              No staff records for this month.
            </p>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="p-3 text-left">Sl No.</th>
                      <th className="p-3 text-left">Staff Name</th>
                      <th className="p-3 text-right">Total</th>
                      <th className="p-3 text-right">Above ₹2,500</th>
                      <th className="p-3 text-left">Payment Mode</th>
                      <th className="p-3 text-left">Travel Modes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map(s => (
                      <tr key={s.id} className="border-t">
                        <td className="p-3">{s.serial_no ?? '—'}</td>
                        <td className="p-3 font-medium">
                          <button type="button" onClick={() => openStaffReport(s)} className="text-blue-700 hover:underline text-left">
                            {s.staff_name}
                          </button>
                        </td>
                        <td className="p-3 text-right">
                          {money(amount(s.total_amount))}
                        </td>
                        <td className="p-3 text-right">
                          {money(amount(s.above_2500))}
                        </td>
                        <td className="p-3">{s.payment_mode || 'Not recorded'}</td>
                        <td className="p-3">
                          {modes
                            .filter(m => m.staff_expense_id === s.id)
                            .map(m => (
                              <div key={m.id}>
                                {m.mode_name}: {money(amount(m.amount))}
                              </div>
                            ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y">
                {staff.map(s => {
                  const staffModes = modes.filter(
                    m => m.staff_expense_id === s.id
                  );

                  return (
                    <article key={s.id} className="p-4">
                      <div className="flex justify-between items-start gap-2 mb-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-400">
                            Serial No. {s.serial_no ?? '—'}
                          </p>
                          <button
                            type="button"
                            onClick={() => openStaffReport(s)}
                            className="font-semibold text-base break-words text-blue-700 text-left"
                          >
                            {s.staff_name}
                          </button>
                        </div>
                        <span className="shrink-0 bg-blue-50 text-blue-700 rounded-lg px-2 py-1 text-sm font-bold">
                          {money(amount(s.total_amount))}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 mb-2">Payment mode: {s.payment_mode || 'Not recorded'}</p>
                      <div className="grid grid-cols-2 gap-2 mb-3">
                        <div className="bg-slate-50 rounded-lg p-2">
                          <p className="text-xs text-slate-500">Total</p>
                          <p className="font-semibold text-sm">
                            {money(amount(s.total_amount))}
                          </p>
                        </div>
                        <div className="bg-purple-50 rounded-lg p-2">
                          <p className="text-xs text-slate-500">Above ₹2,500</p>
                          <p className="font-semibold text-sm text-purple-700">
                            {money(amount(s.above_2500))}
                          </p>
                        </div>
                      </div>

                      {staffModes.length > 0 && (
                        <div>
                          <p className="text-xs text-slate-500 mb-2">
                            Travel Modes
                          </p>
                          <div className="space-y-1">
                            {staffModes.map(m => (
                              <div
                                key={m.id}
                                className="flex justify-between gap-2 text-sm bg-slate-50 rounded-md px-3 py-2"
                              >
                                <span className="break-words">{m.mode_name}</span>
                                <span className="font-medium shrink-0">
                                  {money(amount(m.amount))}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* STUDENT EXPENSES */}
        <section className="bg-white rounded-xl shadow-sm border mb-6 overflow-hidden">
          <div className="p-4 border-b">
            <h3 className="font-bold text-lg">Student Expenses</h3>
            <p className="text-sm text-slate-500">
              {studentExpenses.length} records
            </p>
          </div>

          {!studentExpenses.length ? (
            <p className="p-6 text-center text-slate-500">
              No student records.
            </p>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="p-3 text-left">Sl No.</th>
                      <th className="p-3 text-left">Student Name</th>
                      <th className="p-3 text-left">Class</th>
                      <th className="p-3 text-left">Route</th>
                      <th className="p-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentExpenses.map(exp => {
                      const s = getStudent(exp);

                      return (
                        <tr key={exp.id} className="border-t">
                          <td className="p-3">{s?.serial_no ?? '—'}</td>
                          <td className="p-3 font-medium">
                            <button
                              type="button"
                              onClick={() => openStudentReport(s)}
                              disabled={!s}
                              className="text-blue-700 hover:underline text-left font-semibold"
                            >
                              {s?.student_name ?? 'Unknown student'}
                            </button>
                          </td>
                          <td className="p-3">{s?.class_div ?? '—'}</td>
                          <td className="p-3">{getRoute(s)}</td>
                          <td className="p-3 text-right">
                            {exp.amount === null
                              ? exp.source_value || '—'
                              : money(amount(exp.amount))}
                            <div className="text-xs text-slate-500">{exp.payment_mode || 'Not recorded'}</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden divide-y">
                {studentExpenses.map(exp => {
                  const s = getStudent(exp);
                  const displayAmount = exp.amount === null
                    ? exp.source_value || '—'
                    : money(amount(exp.amount));

                  return (
                    <article key={exp.id} className="p-4">
                      <div className="flex justify-between items-start gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-400">
                            Sl No. {s?.serial_no ?? '—'}
                          </p>
                          <button
                            type="button"
                            onClick={() => openStudentReport(s)}
                            disabled={!s}
                            className="font-semibold break-words text-blue-700 text-left hover:underline"
                          >
                            {s?.student_name ?? 'Unknown student'}
                          </button>
                          <p className="text-sm text-slate-500 mt-1">
                            Class: {s?.class_div ?? '—'}
                          </p>
                        </div>
                        <span className="shrink-0 bg-green-50 text-green-700 rounded-lg px-2 py-1 text-sm font-bold">
                          {displayAmount}
                        </span>
                      </div>

                      <div className="mt-3 bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500 mb-1">Travel Route</p>
                        <p className="text-sm font-medium break-words">
                          {getRoute(s)}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* ROUTE SUMMARY */}
        <section className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="p-4 border-b flex items-center gap-2">
            <Bus className="text-blue-600" />
            <div>
              <h3 className="font-bold text-lg">Route Summary</h3>
              <p className="text-sm text-slate-500">
                Student count and expenses by route
              </p>
            </div>
          </div>

          {routeSummary.map(([name, info]) => (
            <div
              key={name}
              className="p-4 border-b flex justify-between items-center gap-3"
            >
              <div className="min-w-0">
                <p className="font-semibold break-words">{name}</p>
                <p className="text-sm text-slate-500">
                  {info.count} records
                </p>
              </div>
              <strong className="text-blue-700 shrink-0">
                {money(info.total)}
              </strong>
            </div>
          ))}

          {!routeSummary.length && (
            <p className="p-6 text-center text-slate-500">
              No route data.
            </p>
          )}
        </section>

        <footer className="text-center text-xs text-slate-400 py-6">
          SACRED HEART HS · Angadikadavu · Travel Expenses
        </footer>
      </main>
    </div>
  );
}

function Kpi({
  title,
  value,
  icon,
  color
}: {
  title: string;
  value: string;
  icon: ReactNode;
  color: string;
}) {
  const styles: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-700',
    purple: 'bg-purple-50 text-purple-700',
    green: 'bg-green-50 text-green-700',
    orange: 'bg-orange-50 text-orange-700'
  };

  return (
    <div className="bg-white rounded-xl border shadow-sm p-3 sm:p-4 min-w-0">
      <div className="flex justify-between items-center gap-1 mb-3">
        <p className="text-xs sm:text-sm text-slate-500">{title}</p>
        <span className={`p-2 rounded-lg shrink-0 ${styles[color]}`}>
          {icon}
        </span>
      </div>
      <p className="text-base sm:text-xl font-bold break-words">{value}</p>
    </div>
  );
}
