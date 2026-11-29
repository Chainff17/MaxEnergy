import ExcelJS from 'exceljs';
import { download } from './download';
import { aggregate, resources, type State, type Resource } from './domain';
export async function exportExcel(
  state: State,
  month: string,
  unitId: string,
  resource?: Resource,
) {
  const book = new ExcelJS.Workbook();
  book.creator = 'MaxEnergy';
  book.created = new Date();
  const cover = book.addWorksheet('Información');
  cover.columns = [{ width: 30 }, { width: 110 }];
  cover.addRows([
    ['MAXENERGY', 'Reporte interno de control de recursos'],
    ['Clasificación', 'NO OFICIAL · No sustituye modelos 5073, CDA ni Bitácora ONURE.'],
    ['Período', month],
    [
      'Alcance',
      unitId === 'all'
        ? 'Todas las unidades'
        : (state.units.find((u) => u.id === unitId)?.name ?? ''),
    ],
    ['Datos', state.demo ? 'Contiene datos de demostración' : 'Datos registrados por el usuario'],
    ['Fecha de exportación', new Date().toISOString()],
    ['Moneda', 'CUP · Importes introducidos por el usuario; no calculan tarifas oficiales.'],
    ['Aviso', 'Las cantidades de recursos con unidades diferentes nunca se suman.'],
    ['Normativa', 'Referencias documentales pendientes de validación de vigencia y aplicación.'],
  ]);
  const summary = book.addWorksheet('Resumen');
  summary.columns = [
    { header: 'Recurso', key: 'resource', width: 24 },
    { header: 'Unidad de medida', key: 'measure', width: 20 },
    { header: 'Plan', key: 'plan', width: 18 },
    { header: 'Consumo', key: 'quantity', width: 18 },
    { header: 'Ejecución (%)', key: 'percent', width: 18 },
    { header: 'Importe (CUP)', key: 'cost', width: 20 },
  ];
  (Object.keys(resources) as Resource[])
    .filter((r) => !resource || resource === r)
    .forEach((r) => {
      const a = aggregate(state, month, unitId, r);
      summary.addRow({
        resource: resources[r].name,
        measure: resources[r].unit,
        plan: a.plan || null,
        quantity: a.quantity,
        percent: a.percent === null ? null : Math.round(a.percent * 100) / 100,
        cost: a.cost,
      });
    });
  const detail = book.addWorksheet('Registros');
  detail.columns = [
    { header: 'Fecha', key: 'date', width: 15 },
    { header: 'Código unidad', key: 'code', width: 18 },
    { header: 'Unidad organizativa', key: 'unit', width: 28 },
    { header: 'Recurso', key: 'resource', width: 20 },
    { header: 'Cantidad', key: 'quantity', width: 18 },
    { header: 'UM', key: 'measure', width: 12 },
    { header: 'Importe CUP', key: 'cost', width: 18 },
    { header: 'Documento', key: 'reference', width: 24 },
    { header: 'Observaciones', key: 'notes', width: 65 },
  ];
  state.entries
    .filter(
      (e) =>
        e.date.startsWith(month) &&
        (unitId === 'all' || e.unitId === unitId) &&
        (!resource || e.resource === resource),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((e) => {
      const u = state.units.find((u) => u.id === e.unitId);
      detail.addRow({
        ...e,
        code: u?.code,
        unit: u?.name,
        resource: resources[e.resource].name,
        measure: resources[e.resource].unit,
      });
    });
  const plans = book.addWorksheet('Planes');
  plans.columns = [
    { header: 'Mes', key: 'month', width: 15 },
    { header: 'Código unidad', key: 'code', width: 18 },
    { header: 'Unidad organizativa', key: 'unit', width: 28 },
    { header: 'Recurso', key: 'resource', width: 20 },
    { header: 'Cantidad planificada', key: 'quantity', width: 24 },
    { header: 'UM', key: 'measure', width: 12 },
  ];
  state.plans
    .filter(
      (p) =>
        p.month === month &&
        (unitId === 'all' || p.unitId === unitId) &&
        (!resource || p.resource === resource),
    )
    .forEach((p) => {
      const u = state.units.find((u) => u.id === p.unitId);
      plans.addRow({
        ...p,
        code: u?.code,
        unit: u?.name,
        resource: resources[p.resource].name,
        measure: resources[p.resource].unit,
      });
    });
  const units = book.addWorksheet('Unidades');
  units.columns = [
    { header: 'Código', key: 'code', width: 20 },
    { header: 'Nombre', key: 'name', width: 32 },
    { header: 'Ubicación', key: 'location', width: 28 },
    { header: 'Responsable', key: 'responsible', width: 32 },
  ];
  state.units.filter((u) => unitId === 'all' || u.id === unitId).forEach((u) => units.addRow(u));
  for (const sheet of book.worksheets) {
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF194B3D' } };
    sheet.getRow(1).height = 28;
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    if (sheet !== cover)
      sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(1, sheet.rowCount), column: sheet.columnCount },
      };
    sheet.eachRow((row, n) => {
      if (n > 1) {
        row.height = 23;
        row.eachCell((cell) => {
          if (typeof cell.value === 'number') cell.numFmt = '#,##0.00';
        });
      }
    });
  }
  const buffer = await book.xlsx.writeBuffer();
  download(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    `MaxEnergy_${resource ?? 'resumen'}_${month}.xlsx`,
  );
}
