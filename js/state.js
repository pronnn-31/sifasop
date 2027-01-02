let role = 'Admin',
  csvRows = [],
  csvHeaders = [];

let activeActivityType = 'Pemeriksaan';

const periods = { '2 Mingguan': 14, '1 Bulanan': 1, '3 Bulanan': 3, '6 Bulanan': 6, '1 Tahunan': 12 };

const isoToday = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const dateAdd = (date, amount, period) => {
  const d = new Date(date + 'T12:00:00');
  if (period === '2 Mingguan') d.setDate(d.getDate() + 14);
  else d.setMonth(d.getMonth() + amount);
  return d.toISOString().slice(0, 10);
};

const dateFmt = (x) =>
  x ? new Date(x + 'T12:00:00').toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

let maintenanceSchedules = [];

let maintenanceHistory = [];

let userActivityLog = [];

let editingScheduleId = null;

const permissions = {
  Admin: ['✓', '✓', '✓', '✓', '✓'],
  Pengawas: ['✓', '—', '✓', '✓', '—'],
  Petugas: ['✓', '—', '✓', '—', '—'],
};

const menuAccess = {
  Admin: ['dashboard', 'assets', 'certificates', 'changes', 'maintenance', 'import', 'master', 'users', 'reports'],
  Pengawas: ['dashboard', 'assets', 'certificates', 'changes', 'maintenance', 'reports'],
  Petugas: ['dashboard', 'assets', 'maintenance', 'reports'],
};

let stationData = [];

let selectedStation = stationData[1],
  resortChartInstance = null;

const stationLayoutStore = (() => {
  try {
    return JSON.parse(localStorage.getItem('sifasop_station_layouts') || '{}');
  } catch (e) {
    return {};
  }
})();

const stationEquipment = {};

let editingStationCode = null,
  editingEquipmentIndex = null,
  equipmentCrudStationCode = null;
