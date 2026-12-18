import { expect, test } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { basename, extname, join } from 'node:path';
import { download, importByPicker, openEditor, shape } from './helpers';
import { findPrivateModel } from './private-models';

const original = findPrivateModel('.bpmn') ?? '';
const evidence = join('test-data', 'private');
const demo = join(evidence, 'automation-demo.bpmn');
const modelTypes = ['serviceTask', 'dataObjectReference', 'dataStoreReference'];
const automationIds = ['AUTO-PDF', 'AUTO-FACTURAS', 'AUTO-ERP'];
const automationNames = ['Extracción de documentos PDF', 'Validación de facturas', 'Registro automático en ERP'];

async function clickFigure(figure: ReturnType<typeof shape>, type: string): Promise<void> {
  if (type !== 'dataStoreReference') {
    await figure.click();
    return;
  }
  // A connector crosses the center of the store in the original BPMN DI.
  const bounds = await figure.boundingBox();
  if (!bounds) throw new Error('No se encontró el almacén de datos.');
  await figure.click({ position: { x: bounds.width * 0.22, y: bounds.height * 0.55 } });
}

test('AUTO-01 · demostración empresarial con tres fichas y conservación BPMN/DI', async ({ page }, info) => {
  test.skip(!original, 'Usa la muestra privada en Modelos o configura AUTOMATIONHUB_PRIVATE_BPMN.');
  await openEditor(page);
  const xml = await readFile(original, 'utf8');
  const ids = await page.evaluate(({ xml, modelTypes }) => {
    const document = new DOMParser().parseFromString(xml, 'application/xml');
    return modelTypes.map(type => document.getElementsByTagNameNS(
      'http://www.omg.org/spec/BPMN/20100524/MODEL', type
    )[0].getAttribute('id') ?? '');
  }, { xml, modelTypes });
  expect(ids.every(Boolean)).toBe(true);

  await importByPicker(page, original);
  await expect(page.getByRole('heading', { name: basename(original, extname(original)), exact: true })).toBeVisible();
  for (const [index, id] of ids.entries()) {
    await clickFigure(shape(page, id), modelTypes[index]);
    const inspector = page.locator(`app-automation-association[data-associated-element="${id}"]`);
    await inspector.getByRole('combobox', { name: 'Automatización', exact: true }).selectOption(automationIds[index]);
    await inspector.getByRole('button', { name: 'Asociar', exact: true }).click();
    await expect(inspector.getByText(automationIds[index], { exact: true })).toBeVisible();
  }
  await expect(page.locator('.editor-viewport .automation-marker')).toHaveCount(3);
  await mkdir(evidence, { recursive: true });
  await download(page, 'bpmn', demo);

  await importByPicker(page, demo);
  await expect(page.getByRole('heading', { name: 'automation-demo', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Modo vista' }).click();
  await expect(page.locator('.viewer-viewport .automation-marker')).toHaveCount(3);
  for (const [index, id] of ids.entries()) {
    await clickFigure(shape(page, id), modelTypes[index]);
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: automationNames[index], exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Modo edición' }).click();
  const replay = info.outputPath('automation-demo-reimportado.bpmn');
  await download(page, 'bpmn', replay);

  const expected = ids.flatMap((id, index) => ['--expect-automation', id, automationIds[index]]);
  const python = process.env['AUTOMATIONHUB_PYTHON'] || 'python';
  for (const [left, right, flags, report] of [
    [original, demo, expected, 'comparacion-automation-demo.txt'],
    [demo, replay, [], 'comparacion-automation-reimportado.txt']
  ] as const) {
    const run = spawnSync(python, ['tools/compare_bpmn.py', left, right, ...flags], {
      encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' }
    });
    await writeFile(join(evidence, report), (run.stdout ?? '') + (run.stderr ?? ''), 'utf8');
    expect(run.status, `Ver informe privado ${report}`).toBe(0);
  }
});
