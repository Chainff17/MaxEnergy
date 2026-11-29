import React, { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Droplets,
  FileSpreadsheet,
  Flame,
  Fuel,
  Gauge,
  LayoutDashboard,
  Leaf,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  aggregate,
  monthNow,
  resources,
  seed,
  validateEntry,
  validateState,
  type State,
  type Resource,
  type Entry,
} from './domain';
import { download } from './download';
import './styles.css';
const icons = {
  electricidad: Zap,
  combustible: Fuel,
  lubricante: Droplets,
  agua: Waves,
  glp: Flame,
};
const fmt = (v: number, d = 0) =>
  new Intl.NumberFormat('es-CU', { maximumFractionDigits: d }).format(v);
const KEY = 'maxenergy.v1';
const nav = [
  { id: 'dashboard', name: 'Vista general', icon: LayoutDashboard },
  { id: 'resources', name: 'Recursos y consumos', icon: Gauge },
  { id: 'units', name: 'Unidades organizativas', icon: Building2 },
  { id: 'reports', name: 'Reportes y modelos', icon: FileSpreadsheet },
  { id: 'norms', name: 'Marco normativo', icon: BookOpen },
];
const sources = [
  {
    title: 'Manual de Inspección a los Portadores Energéticos',
    label: 'Resolución 152/2018 · MINEM',
    description:
      'Referencia para autocontrol y Bitácora. El anexo identifica las tablas 1A, 1B, 1C, 2A, 2B, 2C, 3A y 3B. No se ha validado su vigencia integral.',
    url: 'http://media.cubadebate.cu/wp-content/uploads/2019/09/Resoluci%C3%B3n-152-del-2018.pdf',
  },
  {
    title: 'Control y uso eficiente de los portadores energéticos',
    label: 'Decreto 110/2024 · Consejo de Ministros',
    description:
      'Referencia sobre control, uso eficiente, fuentes renovables y medidas ante violaciones. Requiere revisión de vigencia y aplicabilidad por un especialista.',
    url: 'http://media.cubadebate.cu/wp-content/uploads/2024/11/goc-2024-o115.pdf',
  },
  {
    title: 'Modelo 5073 · Balance de consumo',
    label: 'ONEI · Referencia histórica SIEN 2017',
    description:
      'Se localizó una referencia histórica, no una plantilla Excel vigente verificada. Debe confirmarse el subnúmero, la variante y la metodología aplicables.',
    url: 'http://www.one.cu/sien2017.htm',
  },
];
function load(): { data: State; error: string } {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { data: seed(), error: '' };
    const data = JSON.parse(raw);
    if (!validateState(data)) throw Error();
    return { data, error: '' };
  } catch {
    return {
      data: { units: [], entries: [], plans: [], demo: false },
      error:
        'No se pudieron leer los datos locales. No se sobrescribirán hasta que realices un cambio. Conserva o restaura tu respaldo.',
    };
  }
}
function App() {
  const [initial] = useState(load);
  const [state, setState] = useState<State>(initial.data);
  const [page, setPage] = useState('dashboard');
  const [month, setMonth] = useState(monthNow());
  const [unit, setUnit] = useState('all');
  const [resource, setResource] = useState<Resource | 'all'>('all');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState<null | 'entry' | 'unit' | 'plan' | 'help'>(null);
  const [toast, setToast] = useState(initial.error);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sidebar, setSidebar] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  function notify(message: string) {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 6500);
  }
  function save(next: State) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      setState(next);
      return true;
    } catch {
      notify('No se pudo guardar. Revisa el espacio o los permisos del navegador.');
      return false;
    }
  }
  const rows = state.entries
    .filter(
      (e) =>
        e.date.startsWith(month) &&
        (unit === 'all' || e.unitId === unit) &&
        (page !== 'resources' || resource === 'all' || resource === e.resource) &&
        `${e.reference} ${state.units.find((u) => u.id === e.unitId)?.name} ${resources[e.resource].name}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const stats = (Object.keys(resources) as Resource[]).map((r) => ({
    id: r,
    ...resources[r],
    ...aggregate(state, month, unit, r),
  }));
  const alerts = stats.filter((r) => r.percent !== null && r.percent > 100);
  const selectedTitle = nav.find((n) => n.id === page)?.name ?? 'Configuración';
  const monthLabel = month
    ? new Date(`${month}-15T12:00:00`).toLocaleDateString('es', { month: 'long', year: 'numeric' })
    : 'Selecciona un mes';
  function open(m: typeof modal) {
    setError('');
    setModal(m);
  }
  async function excel(r?: Resource, exportUnit = unit) {
    setBusy(true);
    try {
      const { exportExcel } = await import('./exports');
      await exportExcel(state, month, exportUnit, r);
      notify('Reporte interno Excel exportado. No es un modelo oficial.');
    } catch {
      notify('No se pudo generar el Excel. Inténtalo nuevamente.');
    } finally {
      setBusy(false);
    }
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const get = (name: string) => String(f.get(name) ?? '').trim();
    if (modal === 'entry') {
      const entry: Entry = {
        id: crypto.randomUUID(),
        date: get('date'),
        unitId: get('unitId'),
        resource: get('resource') as Resource,
        quantity: Number(get('quantity')),
        cost: Number(get('cost')),
        reference: get('reference'),
        notes: get('notes'),
      };
      const issue = validateEntry(entry, state.units);
      if (issue) {
        setError(issue);
        return;
      }
      if (!save({ ...state, entries: [...state.entries, entry] })) return;
    } else if (modal === 'unit') {
      if (state.units.some((u) => u.code.toLowerCase() === get('code').toLowerCase())) {
        setError('Ya existe una unidad con ese código.');
        return;
      }
      if (
        !save({
          ...state,
          units: [
            ...state.units,
            {
              id: crypto.randomUUID(),
              name: get('name'),
              code: get('code'),
              location: get('location'),
              responsible: get('responsible'),
            },
          ],
        })
      )
        return;
    } else if (modal === 'plan') {
      const p = {
        id: crypto.randomUUID(),
        month: get('month'),
        unitId: get('unitId'),
        resource: get('resource') as Resource,
        quantity: Number(get('quantity')),
      };
      if (!(p.quantity > 0) || !Number.isFinite(p.quantity)) {
        setError('El plan debe ser mayor que cero.');
        return;
      }
      if (
        !save({
          ...state,
          plans: [
            ...state.plans.filter(
              (x) => !(x.month === p.month && x.unitId === p.unitId && x.resource === p.resource),
            ),
            p,
          ],
        })
      )
        return;
    }
    setModal(null);
    notify(modal === 'plan' ? 'Plan mensual guardado.' : 'Registro guardado correctamente.');
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error();
      const data = JSON.parse(await file.text());
      if (!validateState(data)) throw Error();
      if (window.confirm('El respaldo reemplazará todos los datos locales. ¿Continuar?')) {
        if (save(data)) {
          setUnit('all');
          notify('Respaldo restaurado.');
        }
      }
    } catch {
      notify('Respaldo inválido. Usa un archivo JSON de MaxEnergy de hasta 10 MB.');
    }
    if (importRef.current) importRef.current.value = '';
  }
  function changePage(id: string) {
    setPage(id);
    setQuery('');
    setSidebar(false);
  }
  const exportButton = (
    <button
      className="btn"
      onClick={() => excel(page === 'resources' && resource !== 'all' ? resource : undefined)}
      disabled={busy}
    >
      <ArrowDownToLine size={16} />
      {busy ? 'Generando…' : 'Exportar Excel'}
    </button>
  );
  return (
    <div className="app">
      <aside className={`sidebar ${sidebar ? 'is-open' : ''}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            changePage('dashboard');
          }}
        >
          <span className="brand-icon">
            <Zap size={23} fill="currentColor" />
          </span>
          <span>
            Max<span className="brand-energy">Energy</span>
            <small>CONTROL QUE TRANSFORMA</small>
          </span>
        </a>
        <div className="workspace">
          <span className="workspace-icon">
            <Building2 size={19} />
          </span>
          <div>
            Mi organización<small>Gestión multiunidad</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-label">PRINCIPAL</div>
        <nav>
          {nav.map((n) => (
            <button
              key={n.id}
              className={page === n.id ? 'active' : ''}
              onClick={() => changePage(n.id)}
            >
              <n.icon size={19} />
              {n.name}
              {n.id === 'reports' && (
                <span aria-hidden="true" className="nav-badge">
                  3
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-card">
            <span className="status-dot" /> Espacio de trabajo local
            <p>Tu información se guarda en este navegador.</p>
            <button onClick={() => changePage('settings')}>
              Gestionar respaldos <ArrowUpRight size={14} />
            </button>
          </div>
          <button
            className={`side-setting ${page === 'settings' ? 'active' : ''}`}
            onClick={() => changePage('settings')}
          >
            <Settings size={19} />
            Configuración
          </button>
          <button className="side-setting" onClick={() => open('help')}>
            <CircleHelp size={19} />
            Ayuda y soporte
          </button>
          <div className="profile">
            <span>GE</span>
            <div>
              Gestor energético<small>Administrador local</small>
            </div>
            <MoreHorizontal size={19} />
          </div>
        </div>
      </aside>
      {sidebar && (
        <button className="scrim" aria-label="Cerrar menú" onClick={() => setSidebar(false)} />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-btn mobile-toggle"
              onClick={() => setSidebar(!sidebar)}
              aria-label="Abrir menú"
            >
              <Menu size={21} />
            </button>
            <span>Espacio de trabajo</span>
            <ChevronRight size={14} />
            <strong>{selectedTitle}</strong>
          </div>
          <div className="top-actions">
            <span className="local-status">
              <span className="status-dot" /> Almacenamiento local
            </span>
            <span className="top-divider" />
            <button
              className="notification icon-btn"
              aria-label="Ver alertas"
              onClick={() => {
                changePage('dashboard');
                notify(
                  alerts.length
                    ? `${alerts.length} recursos superan el plan del período.`
                    : 'No hay excesos sobre los planes registrados. Los recursos sin plan no se evalúan.',
                );
              }}
            >
              <Bell size={19} />
              {alerts.length > 0 && <i />}
            </button>
            <span className="avatar">GE</span>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">GESTIÓN ENERGÉTICA INTELIGENTE</div>
              <h1>{page === 'dashboard' ? 'Cada recurso cuenta.' : selectedTitle}</h1>
              <p>
                {page === 'dashboard'
                  ? 'Una visión clara de tus consumos. Mejores decisiones para tu organización.'
                  : page === 'resources'
                    ? 'Registra, consulta y controla el consumo de cada unidad.'
                    : page === 'units'
                      ? 'Una organización conectada. El control, unidad por unidad.'
                      : page === 'reports'
                        ? 'Tu información organizada, lista para analizar y compartir.'
                        : page === 'norms'
                          ? 'Fuentes documentales y estado de los modelos nacionales.'
                          : 'Administra tu espacio de trabajo y protege tu información.'}
              </p>
            </div>
            {page === 'dashboard' || page === 'resources' ? (
              <button className="btn primary" onClick={() => open('entry')}>
                <Plus size={17} />
                Registrar consumo
              </button>
            ) : page === 'units' ? (
              <button className="btn primary" onClick={() => open('unit')}>
                <Plus size={17} />
                Nueva unidad
              </button>
            ) : null}
          </div>
          {state.demo && (
            <div className="demo-banner">
              <span>
                <span className="demo-tag">DEMO</span> Estás explorando datos de ejemplo. No
                corresponden a una entidad real.
              </span>
              <button onClick={() => changePage('settings')}>
                Configurar mi organización <ArrowRight size={14} />
              </button>
            </div>
          )}
          {(page === 'dashboard' || page === 'resources' || page === 'reports') && (
            <div className="filterbar">
              <div className="filter-group">
                <Building2 size={16} />
                <select
                  aria-label="Filtrar por unidad"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                >
                  <option value="all">Todas las unidades</option>
                  {state.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter-group month-filter">
                <input
                  type="month"
                  aria-label="Período del reporte"
                  value={month}
                  onChange={(e) => e.target.value && setMonth(e.target.value)}
                />
              </div>
              <span className="filter-note">Información del período seleccionado</span>
              {exportButton}
            </div>
          )}
          {page === 'dashboard' && (
            <>
              <div className="section-heading">
                <h2>
                  Resumen de recursos <span> / {monthLabel}</span>
                </h2>
                <span className="subtle">{state.units.length} unidades registradas</span>
              </div>
              <div className="stat-grid">
                {stats.map((s) => {
                  const Icon = icons[s.id];
                  return (
                    <button
                      key={s.id}
                      className="stat-card"
                      onClick={() => {
                        setResource(s.id);
                        changePage('resources');
                      }}
                    >
                      <div className="stat-top">
                        <span className={`resource-icon ${s.id}`}>
                          <Icon size={18} />
                        </span>
                        <span>{s.name}</span>
                        <ArrowUpRight className="stat-arrow" size={15} />
                      </div>
                      <div className="stat-number">
                        {fmt(s.quantity, s.id === 'agua' || s.id === 'lubricante' ? 1 : 0)}{' '}
                        <small>{s.unit}</small>
                      </div>
                      <div className="plan-label">
                        Plan: {s.plan ? `${fmt(s.plan)} ${s.unit}` : 'Sin definir'}
                      </div>
                      <div className="progress">
                        <span
                          style={{
                            width: `${Math.min(s.percent ?? 0, 100)}%`,
                            background: s.percent !== null && s.percent > 100 ? '#d57750' : s.color,
                          }}
                        />
                      </div>
                      <div className="stat-footer">
                        <b className={s.percent !== null && s.percent > 100 ? 'text-warning' : ''}>
                          {s.percent === null ? 'Sin plan' : `${fmt(s.percent, 1)} %`}
                        </b>
                        <span>del plan mensual</span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="dashboard-middle">
                <section className="panel chart-panel">
                  <div className="panel-head">
                    <div>
                      <h2>Consumo vs. planificación</h2>
                      <p>Distribución diaria de electricidad · {monthLabel}</p>
                    </div>
                    <span className="mini-tag">
                      <Zap size={13} /> kWh
                    </span>
                  </div>
                  <ConsumptionChart state={state} month={month} unit={unit} />
                  <div className="chart-foot">
                    <div className="chart-legend">
                      <span>
                        <i className="legend-consumption" />
                        Consumo registrado
                      </span>
                      <span>
                        <i className="legend-plan" />
                        Promedio diario del plan
                      </span>
                    </div>
                    <span className="subtle">Días del mes</span>
                  </div>
                </section>
                <section className="panel health-panel">
                  <div className="panel-head">
                    <h2>Estado del control</h2>
                    <span className="health-icon">
                      <ShieldCheck size={18} />
                    </span>
                  </div>
                  <div className="health-title">
                    {alerts.length ? 'Revisa tus desviaciones' : 'Todo empieza con el control'}
                  </div>
                  <p className="health-copy">
                    {alerts.length
                      ? `${alerts.length} recursos superan su plan mensual.`
                      : 'Compara tus registros y mantén tus planes actualizados.'}
                  </p>
                  <div className="health-item">
                    <span className="check-circle">
                      <Check size={13} />
                    </span>
                    <div>
                      Unidades organizativas
                      <small>{state.units.length} unidades en tu espacio de trabajo</small>
                    </div>
                    <strong>{state.units.length}</strong>
                  </div>
                  <div className="health-item">
                    <span className="amber-circle">
                      <Activity size={13} />
                    </span>
                    <div>
                      Planes de consumo
                      <small>
                        {stats.filter((s) => s.plan > 0).length} de 5 recursos con plan en este
                        filtro
                      </small>
                    </div>
                    <button onClick={() => open('plan')} aria-label="Configurar planes">
                      <ChevronRight size={17} />
                    </button>
                  </div>
                  <div className="health-item">
                    <span className="amber-circle">
                      <FileSpreadsheet size={13} />
                    </span>
                    <div>
                      Formatos nacionales<small>Pendientes de validación</small>
                    </div>
                    <button
                      onClick={() => changePage('reports')}
                      aria-label="Ver formatos nacionales"
                    >
                      <ChevronRight size={17} />
                    </button>
                  </div>
                  <button className="text-link health-link" onClick={() => changePage('norms')}>
                    Consultar marco normativo <ArrowRight size={15} />
                  </button>
                </section>
              </div>
              <section className="panel records-panel">
                <div className="panel-head">
                  <div>
                    <h2>Últimos registros</h2>
                    <p>La actividad más reciente de tus unidades</p>
                  </div>
                  <button
                    className="text-link"
                    onClick={() => {
                      setResource('all');
                      changePage('resources');
                    }}
                  >
                    Ver todos los registros <ArrowRight size={15} />
                  </button>
                </div>
                <Records rows={rows.slice(0, 5)} state={state} />
                {rows.length === 0 && <Empty onClick={() => open('entry')} />}
              </section>
              <div className="insight-banner">
                <span className="insight-icon">
                  <Leaf size={24} />
                </span>
                <div>
                  <strong>Medir es el primer paso para ahorrar.</strong>
                  <p>
                    El control de hoy es la eficiencia de mañana. Cada registro hace la diferencia.
                  </p>
                </div>
                <span>
                  UN USO MÁS RACIONAL <ArrowUpRight size={18} />
                </span>
              </div>
            </>
          )}
          {page === 'resources' && (
            <>
              <div className="resource-tabs">
                <button
                  className={resource === 'all' ? 'selected' : ''}
                  onClick={() => setResource('all')}
                >
                  Todos los recursos
                </button>
                {(Object.keys(resources) as Resource[]).map((r) => {
                  const Icon = icons[r];
                  return (
                    <button
                      key={r}
                      className={resource === r ? 'selected' : ''}
                      onClick={() => setResource(r)}
                    >
                      <Icon size={15} />
                      {resources[r].name}
                    </button>
                  );
                })}
              </div>
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2>Registro de consumos</h2>
                    <p>{rows.length} registros · Importes en CUP</p>
                  </div>
                  <label className="search">
                    <Search size={16} />
                    <input
                      aria-label="Buscar registros"
                      placeholder="Buscar unidad o documento…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                </div>
                <Records
                  rows={rows}
                  state={state}
                  onDelete={(id) => {
                    if (confirm('¿Eliminar este registro? Esta acción no se puede deshacer.')) {
                      if (save({ ...state, entries: state.entries.filter((e) => e.id !== id) }))
                        notify('Registro eliminado.');
                    }
                  }}
                />
                {!rows.length && <Empty onClick={() => open('entry')} />}
              </section>
              <div className="section-heading">
                <h2>Planificación mensual</h2>
                <button className="btn" onClick={() => open('plan')}>
                  <Plus size={15} />
                  Definir plan
                </button>
              </div>
              <div className="panel plan-table">
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Recurso</th>
                        <th>Plan del mes</th>
                        <th>Consumo</th>
                        <th>Ejecución</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats
                        .filter((s) => resource === 'all' || resource === s.id)
                        .map((s) => (
                          <tr key={s.id}>
                            <td>{s.name}</td>
                            <td>{s.plan ? `${fmt(s.plan)} ${s.unit}` : 'Sin definir'}</td>
                            <td>
                              {fmt(s.quantity, 2)} {s.unit}
                            </td>
                            <td>
                              <span
                                className={
                                  s.percent !== null && s.percent > 100 ? 'pill warning' : 'pill'
                                }
                              >
                                {s.percent === null ? 'Sin evaluar' : `${fmt(s.percent, 1)} %`}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
          {page === 'units' && (
            <>
              <div className="section-heading">
                <h2>
                  Directorio de unidades <span> / {state.units.length} registradas</span>
                </h2>
                <button className="btn" onClick={() => excel(undefined, 'all')} disabled={busy}>
                  <ArrowDownToLine size={16} />
                  Exportar directorio Excel
                </button>
              </div>
              <div className="unit-grid">
                {state.units.map((u) => (
                  <section className="panel unit-card" key={u.id}>
                    <div className="unit-top">
                      <span className="unit-symbol">
                        <Building2 size={24} />
                      </span>
                      <span className="pill">{u.code}</span>
                    </div>
                    <h2>{u.name}</h2>
                    <p>{u.location || 'Sin ubicación definida'}</p>
                    <div className="unit-person">
                      <span>
                        {u.responsible
                          .split(' ')
                          .map((w) => w[0])
                          .slice(0, 2)
                          .join('') || '—'}
                      </span>
                      <div>
                        <small>Responsable energético</small>
                        <strong>{u.responsible || 'Pendiente de asignar'}</strong>
                      </div>
                    </div>
                    <div className="unit-card-bottom">
                      <span>{state.entries.filter((e) => e.unitId === u.id).length} registros</span>
                      <button
                        className="text-link"
                        onClick={() => {
                          setUnit(u.id);
                          setResource('all');
                          changePage('resources');
                        }}
                      >
                        Ver consumos <ArrowRight size={15} />
                      </button>
                    </div>
                  </section>
                ))}
                <button className="add-unit" onClick={() => open('unit')}>
                  <Plus size={25} />
                  <strong>Agregar una unidad</strong>
                  <span>Amplía el control de tu organización</span>
                </button>
              </div>
            </>
          )}
          {page === 'reports' && (
            <>
              <section className="report-hero">
                <span className="report-icon">
                  <FileSpreadsheet size={30} />
                </span>
                <div>
                  <span className="eyebrow">EXPORTACIÓN DISPONIBLE</span>
                  <h2>Tu control, en un solo Excel.</h2>
                  <p>Resumen, consumos, planes y unidades en un libro con hojas independientes.</p>
                  <span className="pill">Formato interno · No oficial</span>
                </div>
                <button className="btn primary" onClick={() => excel()} disabled={busy}>
                  <ArrowDownToLine size={16} />
                  {busy ? 'Generando…' : 'Descargar reporte'}
                </button>
              </section>
              <div className="section-heading">
                <h2>Exportar por recurso</h2>
                <span className="subtle">Se aplican los filtros de unidad y período</span>
              </div>
              <div className="export-grid">
                {stats.map((s) => {
                  const Icon = icons[s.id];
                  return (
                    <button
                      className="panel export-card"
                      key={s.id}
                      onClick={() => excel(s.id)}
                      disabled={busy}
                    >
                      <span className={`resource-icon ${s.id}`}>
                        <Icon size={20} />
                      </span>
                      <div>
                        <h3>{s.name}</h3>
                        <p>
                          {fmt(s.quantity, 2)} {s.unit} registrados
                        </p>
                      </div>
                      <ArrowDownToLine size={18} />
                    </button>
                  );
                })}
              </div>
              <div className="section-heading">
                <h2>Modelos nacionales</h2>
                <span className="pending-label">Validación documental pendiente</span>
              </div>
              <div className="panel official-models">
                {[
                  {
                    name: 'Bitácora de portadores energéticos',
                    agency: 'MINEM / ONURE',
                    desc: 'Referencia localizada en el anexo de la Resolución 152/2018. Tablas originales pendientes de implementación y revisión.',
                  },
                  {
                    name: 'Modelo 5073',
                    agency: 'ONEI',
                    desc: 'Balance de consumo de portadores energéticos. Falta obtener la plantilla vigente y confirmar variante y subnúmero.',
                  },
                  {
                    name: 'CDA-001 y CDA-002',
                    agency: 'MEP',
                    desc: 'Planificación y eficiencia energética. Falta obtener las plantillas y las instrucciones vigentes.',
                  },
                ].map((m) => (
                  <div className="official-row" key={m.name}>
                    <span className="document-icon">
                      <FileSpreadsheet size={23} />
                    </span>
                    <div>
                      <h3>
                        {m.name}
                        <small>{m.agency}</small>
                      </h3>
                      <p>{m.desc}</p>
                    </div>
                    <span className="pill warning">No disponible</span>
                  </div>
                ))}
              </div>
              <div className="notice">
                <ShieldCheck size={20} />
                <p>
                  <strong>Transparencia antes que apariencia.</strong> No se generan archivos que
                  imiten un modelo oficial sin validar su estructura. El agua se gestiona como
                  recurso operativo separado, sin atribuirle requisitos de ONURE.
                </p>
              </div>
            </>
          )}
          {page === 'norms' && (
            <>
              <div className="notice normative-notice">
                <BookOpen size={22} />
                <p>
                  <strong>Investigación documental inicial.</strong> Estas fuentes se localizaron en
                  internet. No constituyen una certificación de cumplimiento ni una revisión
                  jurídica exhaustiva. Deben verificarse vigencia, modificaciones y aplicación a tu
                  organización.
                </p>
              </div>
              <div className="source-list">
                {sources.map((s, i) => (
                  <section className="panel source-card" key={s.title}>
                    <span className="source-number">0{i + 1}</span>
                    <div>
                      <span className="eyebrow">{s.label}</span>
                      <h2>{s.title}</h2>
                      <p>{s.description}</p>
                      <a className="text-link" href={s.url} target="_blank" rel="noreferrer">
                        Consultar fuente documental <ArrowUpRight size={15} />
                      </a>
                    </div>
                  </section>
                ))}
              </div>
              <section className="panel scope-panel">
                <h2>Alcance de esta primera versión</h2>
                <p>
                  Registro de consumos e importes, planificación mensual, directorio multiunidad y
                  exportación interna Excel. No incluye balances de inventario, tarjetas de
                  combustible, hojas de ruta, firmas, cierre contable ni un sistema certificado de
                  autocontrol.
                </p>
                <p>
                  El agua se incluye en la gestión operativa. Las obligaciones específicas de agua,
                  lubricantes y GLP deben verificarse con los organismos competentes antes de
                  definir modelos oficiales.
                </p>
              </section>
            </>
          )}
          {page === 'settings' && (
            <div className="settings-layout">
              <section className="panel settings-card">
                <span className="unit-symbol">
                  <ShieldCheck size={25} />
                </span>
                <h2>Tus datos, bajo tu control</h2>
                <p>
                  Esta versión funciona en este navegador. No comparte datos entre dispositivos ni
                  entre usuarios. Exporta respaldos regularmente y evita almacenar información
                  sensible en equipos compartidos.
                </p>
                <div className="settings-summary">
                  <span>
                    <b>{state.units.length}</b> unidades
                  </span>
                  <span>
                    <b>{state.entries.length}</b> consumos
                  </span>
                  <span>
                    <b>{state.plans.length}</b> planes
                  </span>
                </div>
                <button
                  className="btn primary"
                  onClick={() => {
                    download(
                      new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
                      `MaxEnergy_respaldo_${new Date().toISOString().slice(0, 10)}.json`,
                    );
                    notify('Respaldo JSON descargado.');
                  }}
                >
                  <ArrowDownToLine size={16} />
                  Descargar respaldo
                </button>
                <button className="btn" onClick={() => importRef.current?.click()}>
                  Restaurar respaldo JSON
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(e) => restore(e.target.files?.[0])}
                />
              </section>
              <section className="panel settings-card">
                <span className="unit-symbol">
                  <Leaf size={25} />
                </span>
                <h2>Comenzar con datos reales</h2>
                <p>
                  Elimina el conjunto actual y crea tus propias unidades, planes y consumos. Esta
                  acción solo afecta a este navegador y no se puede deshacer sin un respaldo.
                </p>
                <div className="notice">
                  <p>
                    Descarga un respaldo antes de continuar. Los datos de demostración no se mezclan
                    automáticamente con datos oficiales.
                  </p>
                </div>
                <button
                  className="btn danger"
                  onClick={() => {
                    if (
                      confirm(
                        'Se eliminarán TODAS las unidades, consumos y planes locales. ¿Tienes un respaldo y deseas continuar?',
                      )
                    ) {
                      if (save({ units: [], entries: [], plans: [], demo: false })) {
                        setUnit('all');
                        notify('Espacio listo. Crea tu primera unidad.');
                        changePage('units');
                      }
                    }
                  }}
                >
                  Vaciar y comenzar
                </button>
                <button
                  className="text-link"
                  onClick={() => {
                    if (confirm('¿Reemplazar los datos actuales por el ejemplo de demostración?')) {
                      if (save(seed())) {
                        setUnit('all');
                        notify('Demostración cargada.');
                      }
                    }
                  }}
                >
                  Cargar demostración
                </button>
              </section>
              <section className="panel scope-panel">
                <h2>Antes de usarlo en producción</h2>
                <p>
                  Faltan autenticación, permisos por unidad, base de datos compartida, trazabilidad
                  inmutable y validación normativa. Esta versión no utiliza un servidor de datos ni
                  una conexión a Supabase.
                </p>
              </section>
            </div>
          )}
          <footer>
            <span>
              <Zap size={13} /> MaxEnergy <span className="footer-dot">·</span> Control responsable
              de los recursos
            </span>
            <span>
              Versión inicial <span className="footer-dot">·</span>{' '}
              {state.demo ? 'Datos de demostración' : 'Datos locales'}
            </span>
          </footer>
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <CircleHelp size={19} />
          <span>{toast}</span>
          <button onClick={() => setToast('')} aria-label="Cerrar aviso">
            <X size={16} />
          </button>
        </div>
      )}
      {modal && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <Modal
            title={
              modal === 'entry'
                ? 'Registrar consumo'
                : modal === 'unit'
                  ? 'Nueva unidad organizativa'
                  : modal === 'plan'
                    ? 'Definir plan mensual'
                    : 'Bienvenido a MaxEnergy'
            }
            onClose={() => setModal(null)}
          >
            {modal === 'help' ? (
              <div className="help-content">
                <p>
                  1. Crea tus unidades en <strong>Unidades organizativas</strong>.
                </p>
                <p>
                  2. Define sus planes mensuales en <strong>Recursos y consumos</strong>.
                </p>
                <p>3. Registra cada consumo con su documento de respaldo.</p>
                <p>4. Filtra por período o unidad y exporta a Excel.</p>
                <div className="notice">
                  <p>
                    Los archivos Excel son reportes internos, no modelos nacionales oficiales.
                    Guarda un respaldo JSON desde Configuración.
                  </p>
                </div>
                <button className="btn primary" onClick={() => setModal(null)}>
                  Entendido
                </button>
              </div>
            ) : (
              <form onSubmit={submit}>
                {modal === 'unit' ? (
                  <>
                    <label>
                      Nombre de la unidad
                      <input
                        name="name"
                        required
                        maxLength={100}
                        placeholder="Ej. Planta de producción"
                        autoFocus
                      />
                    </label>
                    <div className="form-grid">
                      <label>
                        Código
                        <input name="code" required maxLength={30} placeholder="UEB-004" />
                      </label>
                      <label>
                        Provincia o ubicación
                        <input name="location" maxLength={100} placeholder="Ej. La Habana" />
                      </label>
                    </div>
                    <label>
                      Responsable energético
                      <input name="responsible" maxLength={100} placeholder="Nombre y apellidos" />
                    </label>
                  </>
                ) : (
                  <>
                    {!state.units.length && (
                      <div className="notice">
                        <p>Primero debes crear una unidad organizativa.</p>
                      </div>
                    )}
                    <label>
                      Unidad organizativa
                      <select
                        aria-label="Unidad organizativa"
                        name="unitId"
                        required
                        defaultValue={unit === 'all' ? state.units[0]?.id : unit}
                      >
                        {state.units.map((u) => (
                          <option value={u.id} key={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="form-grid">
                      <label>
                        {modal === 'entry' ? 'Fecha' : 'Mes del plan'}
                        <input
                          name={modal === 'entry' ? 'date' : 'month'}
                          type={modal === 'entry' ? 'date' : 'month'}
                          required
                          defaultValue={
                            modal === 'entry' ? new Date().toISOString().slice(0, 10) : month
                          }
                        />
                      </label>
                      <label>
                        Recurso
                        <select
                          aria-label="Recurso"
                          name="resource"
                          defaultValue={resource === 'all' ? 'electricidad' : resource}
                          onChange={(e) => {
                            const output = e.currentTarget.form?.querySelector('[data-unit]');
                            if (output)
                              output.textContent = resources[e.target.value as Resource].unit;
                          }}
                        >
                          {(Object.keys(resources) as Resource[]).map((r) => (
                            <option key={r} value={r}>
                              {resources[r].name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="form-grid">
                      <label>
                        {modal === 'plan' ? 'Cantidad planificada' : 'Consumo'}{' '}
                        <span data-unit>
                          {resources[resource === 'all' ? 'electricidad' : resource].unit}
                        </span>
                        <input
                          name="quantity"
                          type="number"
                          min="0.001"
                          step="0.001"
                          required
                          placeholder="0,00"
                        />
                      </label>
                      {modal === 'entry' && (
                        <label>
                          Importe total (CUP)
                          <input
                            name="cost"
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            placeholder="0,00"
                          />
                        </label>
                      )}
                    </div>
                    {modal === 'entry' ? (
                      <>
                        <label>
                          Documento de respaldo
                          <input
                            name="reference"
                            maxLength={100}
                            required
                            placeholder="N.º de factura, vale o lectura"
                          />
                        </label>
                        <label>
                          Observaciones <span>(opcional)</span>
                          <textarea
                            name="notes"
                            rows={3}
                            maxLength={1000}
                            placeholder="Detalles del consumo…"
                          />
                        </label>
                      </>
                    ) : (
                      <div className="notice">
                        <p>
                          Si ya existe un plan para esta unidad, recurso y mes, se reemplazará su
                          cantidad.
                        </p>
                      </div>
                    )}
                  </>
                )}
                {error && (
                  <div className="form-error" role="alert">
                    {error}
                  </div>
                )}
                <div className="modal-actions">
                  <button type="button" className="btn" onClick={() => setModal(null)}>
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn primary"
                    disabled={modal !== 'unit' && !state.units.length}
                  >
                    <Check size={16} />
                    Guardar {modal === 'plan' ? 'plan' : modal === 'unit' ? 'unidad' : 'consumo'}
                  </button>
                </div>
              </form>
            )}
          </Modal>
        </div>
      )}
    </div>
  );
}
function Records({
  rows,
  state,
  onDelete,
}: {
  rows: Entry[];
  state: State;
  onDelete?: (id: string) => void;
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Documento / Fecha</th>
            <th>Unidad organizativa</th>
            <th>Recurso</th>
            <th className="numeric">Consumo</th>
            <th className="numeric">Importe (CUP)</th>
            <th>{onDelete ? 'Acción' : 'Registro'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const Icon = icons[e.resource];
            return (
              <tr key={e.id}>
                <td>
                  <strong>{e.reference}</strong>
                  <small>{e.date.split('-').reverse().join('/')}</small>
                </td>
                <td>
                  <span className="table-unit">
                    <Building2 size={14} />
                    {state.units.find((u) => u.id === e.unitId)?.name}
                  </span>
                </td>
                <td>
                  <span className={`resource-label ${e.resource}`}>
                    <Icon size={13} />
                    {resources[e.resource].name}
                  </span>
                </td>
                <td className="numeric">
                  <strong>{fmt(e.quantity, 2)}</strong>{' '}
                  <span className="subtle">{resources[e.resource].unit}</span>
                </td>
                <td className="numeric">{fmt(e.cost, 2)}</td>
                <td>
                  {onDelete ? (
                    <button
                      className="icon-btn delete-btn"
                      aria-label={`Eliminar ${e.reference}`}
                      onClick={() => onDelete(e.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  ) : (
                    <span className="registered">
                      <span />
                      Guardado
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function Empty({ onClick }: { onClick: () => void }) {
  return (
    <div className="empty">
      <Gauge size={32} />
      <h3>Aún no hay consumos en este filtro</h3>
      <p>Registra un consumo o selecciona otro período o unidad.</p>
      <button className="btn" onClick={onClick}>
        <Plus size={16} />
        Registrar consumo
      </button>
    </div>
  );
}
function ConsumptionChart({ state, month, unit }: { state: State; month: string; unit: string }) {
  const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const vals = Array.from({ length: days }, (_, i) =>
    state.entries
      .filter(
        (e) =>
          e.resource === 'electricidad' &&
          e.date === `${month}-${String(i + 1).padStart(2, '0')}` &&
          (unit === 'all' || e.unitId === unit),
      )
      .reduce((s, e) => s + e.quantity, 0),
  );
  const plan = aggregate(state, month, unit, 'electricidad').plan / days;
  const max = Math.max(...vals, plan, 1) * 1.2;
  const w = 680,
    h = 200,
    left = 52,
    right = 16,
    top = 16,
    bottom = 28;
  const x = (i: number) => left + (i * (w - left - right)) / (days - 1);
  const y = (v: number) => h - bottom - (v / max) * (h - top - bottom);
  const points = vals.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label="Gráfico diario de consumo eléctrico y promedio del plan, en kilovatios hora"
      >
        <defs>
          <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6c9f89" stopOpacity=".25" />
            <stop offset="100%" stopColor="#6c9f89" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {Array.from({ length: 5 }, (_, i) => {
          const v = (max * i) / 4;
          return (
            <g key={i}>
              <line
                x1={left}
                x2={w - right}
                y1={y(v)}
                y2={y(v)}
                stroke="#e9eeeb"
                strokeDasharray="3 4"
              />
              <text x={left - 10} y={y(v) + 4} textAnchor="end">
                {fmt(v)}
              </text>
            </g>
          );
        })}
        <polygon
          points={`${left},${h - bottom} ${points} ${w - right},${h - bottom}`}
          fill="url(#area)"
        />
        <polyline
          points={points}
          fill="none"
          stroke="#3c7e63"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {plan > 0 && (
          <line
            x1={left}
            x2={w - right}
            y1={y(plan)}
            y2={y(plan)}
            stroke="#d5ac5e"
            strokeWidth="1.8"
            strokeDasharray="6 5"
          />
        )}
        {[0, 4, 9, 14, 19, 24, days - 1].map((i) => (
          <text key={i} x={x(i)} y={h - 5} textAnchor="middle">
            {String(i + 1).padStart(2, '0')}
          </text>
        ))}
        {vals.map(
          (v, i) =>
            v > 0 && (
              <circle
                key={i}
                cx={x(i)}
                cy={y(v)}
                r={3}
                fill="#fff"
                stroke="#3c7e63"
                strokeWidth={2}
              >
                <title>
                  Día {i + 1}: {fmt(v, 2)} kWh
                </title>
              </circle>
            ),
        )}
      </svg>
    </div>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () =>
      Array.from(
        el?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
        ) ?? [],
      );
    focusables()[0]?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const list = focusables();
        if (e.shiftKey && document.activeElement === list[0]) {
          e.preventDefault();
          list.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === list.at(-1)) {
          e.preventDefault();
          list[0]?.focus();
        }
      }
    }
    document.addEventListener('keydown', key);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', key);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <div className="modal" ref={ref} role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-title">
        <div>
          <span className="eyebrow">MAXENERGY · GESTIÓN DE RECURSOS</span>
          <h2 id="modal-title">{title}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Cerrar ventana">
          <X size={21} />
        </button>
      </div>
      {children}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
