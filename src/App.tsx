import { useState } from 'react';

const menuItems = [
  'Dashboard',
  'Staff Expenses',
  'Student Expenses',
  'Students',
  'Routes',
  'Monthly Reports',
];

const months = [
  'June', 'July', 'August', 'September', 'October',
  'November', 'December', 'January', 'February', 'March',
];

export default function App() {
  const [activeMenu, setActiveMenu] = useState('Dashboard');
  const [selectedMonth, setSelectedMonth] = useState('June');

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-[#12345a] text-white px-5 py-4">
        <h1 className="text-xl font-bold">SHHS Travel Expenses</h1>
        <p className="text-sm text-blue-100">
          Sacred Heart HS, Angadikadavu
        </p>
      </header>

      <div className="max-w-7xl mx-auto p-4 md:p-6">
        <div className="flex flex-wrap gap-2 mb-6">
          {menuItems.map((item) => (
            <button
              key={item}
              onClick={() => setActiveMenu(item)}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${
                activeMenu === item
                  ? 'bg-[#12345a] text-white'
                  : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <main className="bg-white rounded-xl border border-slate-200 p-5 md:p-7">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
            <div>
              <h2 className="text-xl font-bold text-slate-800">
                {activeMenu}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                School financial year
              </p>
            </div>

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
            >
              {months.map((month) => (
                <option key={month} value={month}>
                  {month}
                </option>
              ))}
            </select>
          </div>

          {activeMenu === 'Dashboard' ? (
            <div>
              <p className="text-slate-600 mb-5">
                Welcome to the school travel expenses management system.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {['Staff Expenses', 'Student Expenses', 'Monthly Reports'].map(
                  (title) => (
                    <button
                      key={title}
                      onClick={() => setActiveMenu(title)}
                      className="text-left border border-slate-200 rounded-xl p-5 hover:border-blue-400"
                    >
                      <h3 className="font-semibold text-slate-800">
                        {title}
                      </h3>
                      <p className="text-sm text-slate-500 mt-2">
                        Open {title.toLowerCase()}
                      </p>
                    </button>
                  )
                )}
              </div>

              <p className="mt-6 text-sm text-amber-700 bg-amber-50 rounded-lg p-3">
                Database connection and live records will be configured next.
              </p>
            </div>
          ) : (
            <p className="text-slate-600">
              {activeMenu} – {selectedMonth}. Database connection will be added
              in the next steps.
            </p>
          )}
        </main>
      </div>
    </div>
  );
}
