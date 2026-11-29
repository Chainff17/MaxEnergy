import { chromium as playwright } from '@playwright/test';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { mkdir } from 'node:fs/promises';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

await mkdir('.arena', { recursive: true });
// npm-distributed Chromium avoids a separate browser CDN download in restricted environments.
// The bundled Amazon Linux NSS libraries also work in this Linux sandbox.
const require = createRequire(import.meta.url);
const binaryRoot = join(dirname(require.resolve('@sparticuz/chromium')), '..', 'bin');
const libs = mkdtempSync(join(tmpdir(), 'maxenergy-browser-'));
const archive = join(libs, 'libraries.tar');
writeFileSync(archive, brotliDecompressSync(readFileSync(join(binaryRoot, 'al2023.tar.br'))));
execFileSync('tar', ['xf', archive, '-C', libs]);
const browser = await playwright.launch({
  executablePath: await chromium.executablePath(),
  args: chromium.args,
  headless: true,
  env: {
    ...process.env,
    LD_LIBRARY_PATH: `${join(libs, 'lib')}:${process.env.LD_LIBRARY_PATH ?? ''}`,
  },
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1080 },
  acceptDownloads: true,
  reducedMotion: 'reduce',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const url = process.env.TEST_URL ?? 'http://localhost:5173';
try {
  await page.goto(url);
  await page.getByRole('heading', { name: 'Cada recurso cuenta.' }).waitFor();
  await page.screenshot({ path: '.arena/desktop.png', fullPage: true });
  assert.equal(await page.locator('.stat-card').count(), 5);
  await page.getByRole('button', { name: 'Unidades organizativas', exact: true }).click();
  await page.getByRole('button', { name: 'Nueva unidad', exact: true }).click();
  await page.getByLabel('Nombre de la unidad').fill('Unidad de prueba');
  await page.getByLabel('Código', { exact: true }).fill('TEST-001');
  await page.getByLabel('Provincia o ubicación').fill('La Habana');
  await page.getByLabel('Responsable energético', { exact: true }).fill('Responsable de prueba');
  await page.getByRole('button', { name: 'Guardar unidad' }).click();
  await page.getByRole('heading', { name: 'Unidad de prueba', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Recursos y consumos', exact: true }).click();
  await page.getByLabel('Filtrar por unidad').selectOption({ label: 'Unidad de prueba' });
  await page.getByRole('button', { name: 'Definir plan', exact: true }).click();
  await page.getByLabel('Recurso', { exact: true }).selectOption('agua');
  await page.locator('input[name=quantity]').fill('100');
  await page.getByRole('button', { name: 'Guardar plan' }).click();
  await page.getByRole('button', { name: 'Registrar consumo', exact: true }).first().click();
  await page.getByLabel('Recurso', { exact: true }).selectOption('agua');
  await page.locator('input[name=quantity]').fill('25');
  await page.getByLabel('Importe total (CUP)').fill('75');
  await page.getByLabel('Documento de respaldo').fill('TEST-FACTURA-01');
  await page.getByRole('button', { name: 'Guardar consumo' }).click();
  await page.getByText('TEST-FACTURA-01', { exact: true }).waitFor();
  let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('maxenergy.v1')));
  assert.equal(stored.units.length, 4);
  assert.equal(stored.entries.length, 91);
  await page.reload();
  await page.getByRole('button', { name: 'Recursos y consumos', exact: true }).click();
  await page.getByLabel('Filtrar por unidad').selectOption({ label: 'Unidad de prueba' });
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar Excel', exact: true }).click();
  const download = await dl;
  await download.saveAs('.arena/report.xlsx');
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile('.arena/report.xlsx');
  assert.deepEqual(
    book.worksheets.map((s) => s.name),
    ['Información', 'Resumen', 'Registros', 'Planes', 'Unidades'],
  );
  assert.equal(book.getWorksheet('Registros').rowCount, 2);
  assert.equal(book.getWorksheet('Registros').getCell('H2').value, 'TEST-FACTURA-01');
  assert.equal(book.getWorksheet('Registros').getCell('E2').value, 25);
  const water = book
    .getWorksheet('Resumen')
    .getRows(2, 5)
    .find((r) => r.getCell(1).value === 'Agua');
  assert.equal(water.getCell(3).value, 100);
  assert.equal(water.getCell(4).value, 25);
  assert.equal(water.getCell(5).value, 25);
  assert.match(String(book.getWorksheet('Información').getCell('B2').value), /NO OFICIAL/);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Eliminar TEST-FACTURA-01' }).click();
  await page.getByRole('heading', { name: 'Aún no hay consumos en este filtro' }).waitFor();
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('maxenergy.v1')));
  assert.equal(stored.entries.length, 90);
  await page.getByRole('button', { name: 'Reportes y modelos', exact: true }).click();
  assert.equal(await page.getByText('No disponible', { exact: true }).count(), 3);
  await page.getByRole('button', { name: 'Marco normativo', exact: true }).click();
  assert.equal(await page.locator('.source-card a').count(), 3);
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  const backupDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar respaldo', exact: true }).click();
  const backup = await backupDownload;
  await backup.saveAs('.arena/backup.json');
  const backupState = JSON.parse(readFileSync('.arena/backup.json', 'utf8'));
  assert.equal(backupState.units.length, 4);
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"demo":true}'),
  });
  await page.getByRole('status').filter({ hasText: 'Respaldo inválido' }).waitFor();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('maxenergy.v1')).units.length),
    4,
  );
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Vaciar y comenzar', exact: true }).click();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('maxenergy.v1')).units.length),
    0,
  );
  await page.getByRole('button', { name: 'Configuración', exact: true }).click();
  page.once('dialog', (d) => d.accept());
  await page.locator('input[type=file]').setInputFiles('.arena/backup.json');
  await page.getByRole('status').filter({ hasText: 'Respaldo restaurado' }).waitFor();
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('maxenergy.v1')).units.length),
    4,
  );
  await page.getByRole('button', { name: 'Cerrar aviso' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await page.getByRole('button', { name: 'Vista general', exact: true }).click();
  await page.screenshot({ path: '.arena/mobile.png', fullPage: true });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    true,
    'mobile horizontal overflow',
  );
  await page.getByRole('button', { name: 'Registrar consumo', exact: true }).first().click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: navigation, unit creation, monthly plans, consumption save/delete/persistence, filtered Excel workbook, official model restrictions, mobile layout, modal Escape.',
  );
} finally {
  await browser.close();
}
