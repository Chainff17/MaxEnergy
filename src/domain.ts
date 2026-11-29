export const resources = {
  electricidad: { name: 'Electricidad', unit: 'kWh', color: '#d69d31' },
  combustible: { name: 'Combustibles', unit: 'L', color: '#427c67' },
  lubricante: { name: 'Lubricantes', unit: 'L', color: '#7d73aa' },
  agua: { name: 'Agua', unit: 'm³', color: '#5c9fc6' },
  glp: { name: 'Gas licuado', unit: 'kg', color: '#d78162' },
} as const;
export type Resource = keyof typeof resources;
export type Unit = {
  id: string;
  name: string;
  code: string;
  location: string;
  responsible: string;
};
export type Entry = {
  id: string;
  date: string;
  unitId: string;
  resource: Resource;
  quantity: number;
  cost: number;
  reference: string;
  notes: string;
};
export type Plan = {
  id: string;
  month: string;
  unitId: string;
  resource: Resource;
  quantity: number;
};
export type State = { units: Unit[]; entries: Entry[]; plans: Plan[]; demo: boolean };
export const monthNow = () => new Date().toISOString().slice(0, 7);
export function validateEntry(e: Entry, units: Unit[]): string | null {
  if (!units.some((u) => u.id === e.unitId)) return 'Selecciona una unidad válida.';
  if (!Object.hasOwn(resources, e.resource)) return 'Selecciona un recurso válido.';
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(e.date) ||
    !Number.isFinite(Date.parse(e.date)) ||
    new Date(e.date).toISOString().slice(0, 10) !== e.date
  )
    return 'Introduce una fecha válida.';
  if (!Number.isFinite(e.quantity) || e.quantity <= 0) return 'El consumo debe ser mayor que cero.';
  if (!Number.isFinite(e.cost) || e.cost < 0) return 'El importe no puede ser negativo.';
  if (!e.reference.trim()) return 'Indica el documento de respaldo.';
  return null;
}
export function aggregate(state: State, month: string, unitId: string, resource: Resource) {
  const entries = state.entries.filter(
    (e) =>
      e.date.startsWith(month) &&
      (unitId === 'all' || e.unitId === unitId) &&
      e.resource === resource,
  );
  const quantity = entries.reduce((s, e) => s + e.quantity, 0);
  const plan = state.plans
    .filter(
      (p) =>
        p.month === month && (unitId === 'all' || p.unitId === unitId) && p.resource === resource,
    )
    .reduce((s, p) => s + p.quantity, 0);
  return {
    quantity,
    plan,
    cost: entries.reduce((s, e) => s + e.cost, 0),
    percent: plan > 0 ? (quantity / plan) * 100 : null,
  };
}
export function seed(): State {
  const month = monthNow();
  const units: Unit[] = [
    {
      id: 'u1',
      name: 'Sede central',
      code: 'UEB-001',
      location: 'La Habana',
      responsible: 'María Rodríguez',
    },
    {
      id: 'u2',
      name: 'Planta de producción',
      code: 'UEB-002',
      location: 'Matanzas',
      responsible: 'Carlos Pérez',
    },
    {
      id: 'u3',
      name: 'Centro de distribución',
      code: 'UEB-003',
      location: 'Villa Clara',
      responsible: 'Ana Martínez',
    },
  ];
  const totals = [18450, 2360, 128, 384, 246];
  const plans = [24000, 3000, 180, 500, 300];
  const entries: Entry[] = [];
  const ps: Plan[] = [];
  (Object.keys(resources) as Resource[]).forEach((resource, ri) =>
    units.forEach((u, ui) => {
      const share = [0.4, 0.38, 0.22][ui];
      ps.push({
        id: `p${ri}${ui}`,
        month,
        unitId: u.id,
        resource,
        quantity: Math.round(plans[ri] * share),
      });
      [3, 8, 13, 18, 23, 27].forEach((day, di) =>
        entries.push({
          id: `e${ri}${ui}${di}`,
          date: `${month}-${String(day).padStart(2, '0')}`,
          unitId: u.id,
          resource,
          quantity: Math.round(((totals[ri] * share) / 6) * 100) / 100,
          cost: Math.round(((totals[ri] * share) / 6) * [3.2, 25, 80, 4, 18][ri] * 100) / 100,
          reference: `DEM-${ri + 1}${ui + 1}0${di + 1}`,
          notes: 'Registro de demostración. No corresponde a una entidad real.',
        }),
      );
    }),
  );
  return { units, entries, plans: ps, demo: true };
}
export function validateState(value: unknown): value is State {
  if (!value || typeof value !== 'object') return false;
  const s = value as State;
  if (
    !Array.isArray(s.units) ||
    !Array.isArray(s.entries) ||
    !Array.isArray(s.plans) ||
    typeof s.demo !== 'boolean'
  )
    return false;
  const unique = (items: { id: string }[]) =>
    items.every((x) => x && typeof x === 'object' && typeof x.id === 'string' && x.id.length > 0) &&
    new Set(items.map((x) => x.id)).size === items.length;
  return (
    unique(s.units) &&
    unique(s.entries) &&
    unique(s.plans) &&
    s.units.every(
      (u) =>
        [u.name, u.code, u.location, u.responsible].every((v) => typeof v === 'string') &&
        u.name.trim() &&
        u.code.trim(),
    ) &&
    new Set(s.units.map((u) => u.code.trim().toLowerCase())).size === s.units.length &&
    s.entries.every(
      (e) =>
        typeof e.date === 'string' &&
        typeof e.unitId === 'string' &&
        typeof e.resource === 'string' &&
        typeof e.reference === 'string' &&
        typeof e.notes === 'string' &&
        !validateEntry(e, s.units),
    ) &&
    s.plans.every(
      (p) =>
        typeof p.month === 'string' &&
        /^\d{4}-(0[1-9]|1[0-2])$/.test(p.month) &&
        s.units.some((u) => u.id === p.unitId) &&
        Object.hasOwn(resources, p.resource) &&
        Number.isFinite(p.quantity) &&
        p.quantity > 0,
    ) &&
    new Set(s.plans.map((p) => `${p.unitId}:${p.resource}:${p.month}`)).size === s.plans.length
  );
}
