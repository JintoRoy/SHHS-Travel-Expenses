

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, Pencil, Trash2, X, Save, RefreshCw } from 'lucide-react';

type Staff = {
  id: number;
  serial_no: number | null;
  staff_name: string;
  total_amount: number | string;
  above_2500: number | string | null;
  payment_mode: string | null;
};

type Mode = {
  id: number;
  staff_expense_id: number;
  mode_name: string;
  amount: number | string | null;
};

type Student = {
  id: number;
  serial_no: number | null;
  student_name: string;
  class_div: string | null;
};

type StudentExpense = {
  id: number;
  student_id: number;
  amount: number | string | null;
  source_value: string | null;
  payment_mode: string | null;
};

type Props = {
  monthId: number;
  hasOriginalData: boolean;
  onClose: () => void;
};

const toNumber = (v: string | number | null | undefined) =>
  Number(v ?? 0) || 0;

const inputClass =
  'w-full border border-slate-300 rounded-lg p-3 text-base bg-white';

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium';

export default function AdminPanel({
  monthId,
  hasOriginalData,
  onClose
}: Props) {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [modes, setModes] = useState<Mode[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [studentExpenses, setStudentExpenses] = useState<StudentExpense[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [staffOpen, setStaffOpen] = useState(false);
  const [staffId, setStaffId] = useState<number | null>(null);
  const [staffSerial, setStaffSerial] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffPaymentMode, setStaffPaymentMode] = useState('Cash');
  const [modeRows, setModeRows] = useState([
    { mode_name: '', amount: '' }
  ]);

  const [studentOpen, setStudentOpen] = useState(false);
  const [studentExpenseId, setStudentExpenseId] = useState<number | null>(null);
  const [studentId, setStudentId] = useState('');
  const [studentAmount, setStudentAmount] = useState('');
  const [studentPaymentMode, setStudentPaymentMode] = useState('Cash');

  async function load() {
    setBusy(true);
    setError('');

    try {
      const [sr, mr, er, allStudents] = await Promise.all([
        supabase.from('staff_monthly_expenses')
          .select('id, serial_no, staff_name, total_amount, above_2500, payment_mode')
          .eq('month_id', monthId)
          .order('serial_no'),

        supabase.from('staff_expense_modes')
          .select('id, staff_expense_id, mode_name, amount'),

        supabase.from('student_monthly_expenses')
          .select('id, student_id, amount, source_value, payment_mode')
          .eq('month_id', monthId),

        supabase.from('students')
          .select('id, serial_no, student_name, class_div')
          .order('serial_no')
      ]);

      if (sr.error) throw sr.error;
      if (mr.error) throw mr.error;
      if (er.error) throw er.error;
      if (allStudents.error) throw allStudents.error;

      setStaff((sr.data ?? []) as Staff[]);
      setModes((mr.data ?? []) as Mode[]);
      setStudentExpenses((er.data ?? []) as StudentExpense[]);
      setStudents((allStudents.data ?? []) as Student[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load records.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    load();
  }, [monthId]);

  const totalForModes = useMemo(
    () => modeRows.reduce(
      (sum, row) => sum + toNumber(row.amount),
      0
    ),
    [modeRows]
  );

  function openNewStaff() {
    setStaffId(null);
    setStaffSerial('');
    setStaffName('');
    setStaffPaymentMode('Cash');
    setModeRows([{ mode_name: '', amount: '' }]);
    setStaffOpen(true);
  }

  function openEditStaff(row: Staff) {
    const current = modes.filter(
      m => m.staff_expense_id === row.id
    );

    setStaffId(row.id);
    setStaffSerial(
      row.serial_no == null ? '' : String(row.serial_no)
    );
    setStaffName(row.staff_name);
    setStaffPaymentMode(row.payment_mode || 'Not recorded');

    setModeRows(
      current.length
        ? current.map(m => ({
            mode_name: m.mode_name,
            amount: String(m.amount ?? '')
          }))
        : [{
            mode_name: '',
            amount: String(row.total_amount ?? '')
          }]
    );

    setStaffOpen(true);
  }

  async function saveStaff() {
    const cleanName = staffName.trim();

    const cleanModes = modeRows
      .map(x => ({
        mode_name: x.mode_name.trim(),
        amount: toNumber(x.amount)
      }))
      .filter(x => x.mode_name && x.amount >= 0);

    if (!cleanName) {
      setError('Enter staff name.');
      return;
    }

    if (!cleanModes.length) {
      setError('Add at least one travel mode and amount.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const total = cleanModes.reduce(
        (sum, x) => sum + x.amount,
        0
      );

      let id = staffId;

      if (id === null) {
        const { data, error: e } = await supabase
          .from('staff_monthly_expenses')
          .insert({
            month_id: monthId,
            serial_no: staffSerial.trim()
              ? Number(staffSerial)
              : null,
            staff_name: cleanName,
            total_amount: total,
            payment_mode: staffPaymentMode
          })
          .select('id')
          .single();

        if (e) throw e;
        id = data.id;
      } else {
        const { error: e } = await supabase
          .from('staff_monthly_expenses')
          .update({
            serial_no: staffSerial.trim()
              ? Number(staffSerial)
              : null,
            staff_name: cleanName,
            total_amount: total,
            payment_mode: staffPaymentMode
          })
          .eq('id', id);

        if (e) throw e;

        const { error: deleteError } = await supabase
          .from('staff_expense_modes')
          .delete()
          .eq('staff_expense_id', id);

        if (deleteError) throw deleteError;
      }

      const { error: modeError } = await supabase
        .from('staff_expense_modes')
        .insert(
          cleanModes.map(x => ({
            staff_expense_id: id,
            mode_name: x.mode_name,
            amount: x.amount
          }))
        );

      if (modeError) throw modeError;

      setStaffOpen(false);
      setMessage('Staff expense saved.');
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not save staff expense.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteStaff(row: Staff) {
    if (!window.confirm(
      'Delete this staff expense for the selected month only?'
    )) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { error: modeError } = await supabase
        .from('staff_expense_modes')
        .delete()
        .eq('staff_expense_id', row.id);

      if (modeError) throw modeError;

      const { error: rowError } = await supabase
        .from('staff_monthly_expenses')
        .delete()
        .eq('id', row.id);

      if (rowError) throw rowError;

      setMessage('Staff expense deleted for this month.');
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not delete staff expense.'
      );
    } finally {
      setBusy(false);
    }
  }

  function openNewStudent() {
    setStudentExpenseId(null);
    setStudentId('');
    setStudentAmount('');
    setStudentPaymentMode('Cash');
    setStudentOpen(true);
  }

  function openEditStudent(row: StudentExpense) {
    setStudentExpenseId(row.id);
    setStudentId(String(row.student_id));
    setStudentAmount(
      row.amount == null ? '' : String(row.amount)
    );
    setStudentPaymentMode(row.payment_mode || 'Not recorded');
    setStudentOpen(true);
  }

  async function saveStudent() {
    if (!studentId) {
      setError('Select a student.');
      return;
    }

    if (
      studentAmount.trim() === '' ||
      !Number.isFinite(Number(studentAmount)) ||
      Number(studentAmount) < 0
    ) {
      setError('Enter a valid amount (zero or more).');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const payload = {
        student_id: Number(studentId),
        month_id: monthId,
        amount: Number(studentAmount),
        source_value: null,
        payment_mode: studentPaymentMode
      };

      const result = studentExpenseId === null
        ? await supabase
            .from('student_monthly_expenses')
            .insert(payload)
        : await supabase
            .from('student_monthly_expenses')
            .update({
              amount: payload.amount,
              source_value: null,
              payment_mode: payload.payment_mode
            })
            .eq('id', studentExpenseId);

      if (result.error) throw result.error;

      setStudentOpen(false);
      setMessage('Student expense saved.');
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not save student expense. Check whether this student already has an entry for this month.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteStudent(row: StudentExpense) {
    if (!window.confirm(
      'Delete this student expense for the selected month only?'
    )) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { error: e } = await supabase
        .from('student_monthly_expenses')
        .delete()
        .eq('id', row.id);

      if (e) throw e;

      setMessage('Student expense deleted for this month.');
      await load();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not delete student expense.'
      );
    } finally {
      setBusy(false);
    }
  }

  const studentName = (id: number) => {
    const s = students.find(x => x.id === id);
    return s
      ? s.student_name + (s.class_div ? ' · ' + s.class_div : '')
      : 'Unknown student';
  };

  return (
    <section className="bg-white border border-blue-200 rounded-xl shadow-sm mb-6 overflow-hidden">
      <div className="bg-blue-50 p-4 flex justify-between items-center gap-3">
        <div>
          <h2 className="font-bold text-lg text-slate-900">
            Admin Data Management
          </h2>
          <p className="text-sm text-slate-600">
            Changes apply only to the selected month.
          </p>
        </div>

        <button
          onClick={onClose}
          className={buttonClass + ' bg-white border'}
          aria-label="Close admin panel"
        >
          <X size={18} />
        </button>
      </div>

      {!hasOriginalData && (
        <div className="m-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
          This month has no original staff data. Adding a record will create the first staff entry for this month.
        </div>
      )}

      {error && (
        <div className="mx-4 mt-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
          {error}
        </div>
      )}

      {message && (
        <div className="mx-4 mt-4 p-3 rounded-lg bg-green-50 text-green-700 text-sm">
          {message}
        </div>
      )}

      <div className="p-4 border-b">
        <div className="flex justify-between items-center gap-2 mb-3">
          <div>
            <h3 className="font-semibold">Staff Expenses</h3>
            <p className="text-xs text-slate-500">
              {staff.length} records
            </p>
          </div>

          <button
            onClick={openNewStaff}
            className={buttonClass + ' bg-blue-600 text-white'}
          >
            <Plus size={16} /> Add Staff
          </button>
        </div>

        {staff.map(row => (
          <div
            key={row.id}
            className="border rounded-lg p-3 mb-2 flex justify-between items-center gap-2"
          >
            <div className="min-w-0">
              <p className="font-medium break-words">
                {row.staff_name}
              </p>
              <p className="text-sm text-slate-500">
                {'Sl ' + (row.serial_no ?? '—') + ' · ₹' +
                  Number(row.total_amount).toLocaleString('en-IN') +
                  ' · ' + (row.payment_mode || 'Not recorded')}
              </p>
            </div>

            <div className="flex gap-1 shrink-0">
              <button
                onClick={() => openEditStaff(row)}
                className={buttonClass + ' bg-slate-100'}
                aria-label="Edit staff"
              >
                <Pencil size={16} />
              </button>

              <button
                onClick={() => deleteStaff(row)}
                className={buttonClass + ' bg-red-50 text-red-700'}
                aria-label="Delete staff expense"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}

        {!staff.length && (
          <p className="text-sm text-slate-500">
            No staff expenses for this month.
          </p>
        )}
      </div>

      <div className="p-4">
        <div className="flex justify-between items-center gap-2 mb-3">
          <div>
            <h3 className="font-semibold">Student Expenses</h3>
            <p className="text-xs text-slate-500">
              {studentExpenses.length} records
            </p>
          </div>

          <button
            onClick={openNewStudent}
            className={buttonClass + ' bg-blue-600 text-white'}
          >
            <Plus size={16} /> Add Student
          </button>
        </div>

        {studentExpenses.map(row => (
          <div
            key={row.id}
            className="border rounded-lg p-3 mb-2 flex justify-between items-center gap-2"
          >
            <div className="min-w-0">
              <p className="font-medium break-words">
                {studentName(row.student_id)}
              </p>
              <p className="text-sm text-slate-500">
                {row.amount == null
                  ? (row.source_value || '—')
                  : '₹' + Number(row.amount).toLocaleString('en-IN')}
                {' · ' + (row.payment_mode || 'Not recorded')}
              </p>
            </div>

            <div className="flex gap-1 shrink-0">
              <button
                onClick={() => openEditStudent(row)}
                className={buttonClass + ' bg-slate-100'}
                aria-label="Edit student expense"
              >
                <Pencil size={16} />
              </button>

              <button
                onClick={() => deleteStudent(row)}
                className={buttonClass + ' bg-red-50 text-red-700'}
                aria-label="Delete student expense"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}

        {!studentExpenses.length && (
          <p className="text-sm text-slate-500">
            No student expenses for this month.
          </p>
        )}
      </div>

      {staffOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl p-4 w-full max-w-lg max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">
                {staffId === null ? 'Add Staff Expense' : 'Edit Staff Expense'}
              </h3>
              <button onClick={() => setStaffOpen(false)}>
                <X />
              </button>
            </div>

            <label className="block text-sm font-medium mb-1">
              Staff name
            </label>
            <input
              className={inputClass + ' mb-3'}
              value={staffName}
              onChange={e => setStaffName(e.target.value)}
              placeholder="Staff name"
            />

            <label className="block text-sm font-medium mb-1">
              Serial number (optional)
            </label>
            <input
              className={inputClass + ' mb-3'}
              type="number"
              value={staffSerial}
              onChange={e => setStaffSerial(e.target.value)}
              placeholder="Serial number"
            />

            <label className="block text-sm font-medium mb-1">Payment mode</label>
            <select
              className={inputClass + ' mb-4'}
              value={staffPaymentMode}
              onChange={e => setStaffPaymentMode(e.target.value)}
            >
              <option value="Cash">Cash</option>
              <option value="Online">Online</option>
              <option value="Not recorded">Not recorded</option>
            </select>

            <div className="flex justify-between items-center mb-2">
              <p className="font-semibold">Travel modes and amounts</p>
              <button
                onClick={() => setModeRows([
                  ...modeRows,
                  { mode_name: '', amount: '' }
                ])}
                className="text-blue-700 text-sm"
              >
                <Plus size={15} className="inline" /> Add mode
              </button>
            </div>

            {modeRows.map((row, index) => (
              <div
                key={index}
                className="grid grid-cols-[1fr_110px_36px] gap-2 mb-2"
              >
                <input
                  className={inputClass}
                  value={row.mode_name}
                  onChange={e => setModeRows(modeRows.map((x, i) =>
                    i === index
                      ? { ...x, mode_name: e.target.value }
                      : x
                  ))}
                  placeholder="Travel mode"
                />

                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  value={row.amount}
                  onChange={e => setModeRows(modeRows.map((x, i) =>
                    i === index
                      ? { ...x, amount: e.target.value }
                      : x
                  ))}
                  placeholder="Amount"
                />

                <button
                  disabled={modeRows.length === 1}
                  onClick={() => setModeRows(
                    modeRows.filter((_, i) => i !== index)
                  )}
                  className="text-red-600 disabled:opacity-30"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}

            <div className="bg-slate-50 rounded-lg p-3 flex justify-between mb-4">
              <span className="font-medium">Calculated total</span>
              <strong>₹{totalForModes.toLocaleString('en-IN')}</strong>
            </div>

            <button
              disabled={busy}
              onClick={saveStaff}
              className={buttonClass + ' bg-blue-600 text-white w-full'}
            >
              <Save size={16} /> Save Staff Expense
            </button>
          </div>
        </div>
      )}

      {studentOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl p-4 w-full max-w-lg">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">
                {studentExpenseId === null
                  ? 'Add Student Expense'
                  : 'Edit Student Expense'}
              </h3>
              <button onClick={() => setStudentOpen(false)}>
                <X />
              </button>
            </div>

            <label className="block text-sm font-medium mb-1">
              Student
            </label>

            <select
              disabled={studentExpenseId !== null}
              className={inputClass + ' mb-3'}
              value={studentId}
              onChange={e => setStudentId(e.target.value)}
            >
              <option value="">Select student</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>
                  {s.serial_no ?? ''} · {s.student_name}
                  {s.class_div ? ' · ' + s.class_div : ''}
                </option>
              ))}
            </select>

            <label className="block text-sm font-medium mb-1">
              Amount (₹)
            </label>
            <input
              className={inputClass + ' mb-3'}
              type="number"
              min="0"
              value={studentAmount}
              onChange={e => setStudentAmount(e.target.value)}
              placeholder="Enter amount"
            />

            <label className="block text-sm font-medium mb-1">Payment mode</label>
            <select
              className={inputClass + ' mb-4'}
              value={studentPaymentMode}
              onChange={e => setStudentPaymentMode(e.target.value)}
            >
              <option value="Cash">Cash</option>
              <option value="Online">Online</option>
              <option value="Not recorded">Not recorded</option>
            </select>

            <button
              disabled={busy}
              onClick={saveStudent}
              className={buttonClass + ' bg-blue-600 text-white w-full'}
            >
              <Save size={16} /> Save Student Expense
            </button>
          </div>
        </div>
      )}

      <div className="p-4 border-t flex justify-end">
        <button
          disabled={busy}
          onClick={load}
          className={buttonClass + ' border bg-white'}
        >
          <RefreshCw
            size={16}
            className={busy ? 'animate-spin' : ''}
          />
          Refresh records
        </button>
      </div>
    </section>
  );
}
