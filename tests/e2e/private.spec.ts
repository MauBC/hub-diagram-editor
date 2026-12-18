import { expect, test, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { basename, extname, join } from 'node:path';
import { documentActivity, download, importByPicker, openEditor, shape, taskName } from './helpers';
import { findPrivateModel } from './private-models';

const root = join('test-data', 'private');
const candidates = join(root, 'bizagi');
const original = findPrivateModel('.bpmn') ?? '';
const native = findPrivateModel('.bpm');
const python = process.env['AUTOMATIONHUB_PYTHON'] || 'python';

async function compare(left: string, right: string, report: string, expected: string[] = []): Promise<void> {
  const run = spawnSync(python, ['tools/compare_bpmn.py', left, right, ...expected], {
    encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' }
  });
  await writeFile(join(root, report), (run.stdout ?? '') + (run.stderr ?? ''), 'utf8');
  expect(run.status, `Consultar informe privado ${report}`).toBe(0);
}

async function openReal(page: Page): Promise<void> {
  test.skip(!original, 'Usa la muestra privada en Modelos o configura AUTOMATIONHUB_PRIVATE_BPMN.');
  await openEditor(page);
  await importByPicker(page, original);
  await expect(page.getByRole('heading', { name: basename(original, extname(original)), exact: true })).toBeVisible();
}

async function reimport(page: Page, file: string): Promise<void> {
  await importByPicker(page, file);
  await expect(page.getByRole('heading', { name: basename(file, '.bpmn'), exact: true })).toBeVisible();
  await expect(page.locator('.djs-connection')).toHaveCount(30);
}

test('TEST-02 · visualizar el archivo BPMN real', async ({ page }) => {
  await openReal(page);
  const figures = await page.evaluate(source => {
    const bpmn = new DOMParser().parseFromString(source, 'application/xml');
    const types = new Map([...bpmn.getElementsByTagNameNS(
      'http://www.omg.org/spec/BPMN/20100524/MODEL', '*'
    )].map(element => [element.getAttribute('id'), element.localName]));
    const shapes = document.querySelectorAll('.diagram-viewport .djs-shape');
    const edges = document.querySelectorAll('.diagram-viewport .djs-connection');
    const rendered = [...shapes].map(shape => types.get(shape.getAttribute('data-element-id')));
    const count = (type: string) => rendered.filter(actual => actual === type).length;
    return {
      edges: edges.length, figures: rendered.filter(Boolean).length,
      lanes: count('lane'), pools: count('participant'), annotations: count('textAnnotation'),
      dataObjects: count('dataObjectReference'), stores: count('dataStoreReference'),
      tasks: count('serviceTask') + count('userTask') + count('receiveTask'),
      events: count('startEvent') + count('endEvent'),
      gateways: count('exclusiveGateway') + count('parallelGateway')
    };
  }, await readFile(original, 'utf8'));
  expect(figures).toEqual({
    edges: 30, figures: 36, lanes: 5, pools: 2, annotations: 5, dataObjects: 1, stores: 1,
    tasks: 16, events: 3, gateways: 2
  });
  const stats = page.getByLabel('Estadísticas del documento');
  for (const label of ['16 Actividades', '3 Eventos', '2 Compuertas', '2 Participantes', '5 Carriles', '30 Conexiones']) {
    await expect(stats).toContainText(label);
  }
  await expect(page.getByRole('button', { name: '0 advertencias de importación' })).toBeVisible();
});

test('TEST-03 / TEST-06 · editar una tarea en el lienzo y comparar el round-trip', async ({ page }) => {
  await openReal(page);
  const { id } = await documentActivity(page, await readFile(original, 'utf8'));
  const edit = 'Actividad editada en el portal';
  const task = shape(page, id);
  await task.dblclick();
  await page.locator('.djs-direct-editing-content').fill(edit);
  await page.keyboard.press('Enter');
  await expect(task).toContainText('Actividad editada');
  await expect(page.getByText('Cambios pendientes')).toBeVisible();
  await mkdir(candidates, { recursive: true });
  const output = join(candidates, 'proceso-editado.bpmn');
  const xml = await download(page, 'bpmn', output);
  expect(await taskName(page, xml, id)).toBe(edit);
  await reimport(page, output);
  await expect(shape(page, id)).toContainText('Actividad editada');
  const replay = join(root, 'proceso-editado-reimportado.bpmn');
  await download(page, 'bpmn', replay);
  await compare(original, output, 'comparacion-editado.txt', ['--expect-name', id, edit]);
  await compare(output, replay, 'comparacion-editado-reimportado.txt');
});

test('TEST-04 · regla programática, deshacer, rehacer y descargar', async ({ page }) => {
  await openReal(page);
  const activity = await documentActivity(page, await readFile(original, 'utf8'));
  const task = shape(page, activity.id);
  await task.click();
  await page.getByRole('button', { name: 'Reglas', exact: true }).click();
  await expect(page.getByText(activity.id, { exact: true })).toBeVisible();
  await expect(page.getByText('bpmn:ServiceTask', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar regla' }).click();
  const expected = activity.name ? `[REVISADO] ${activity.name}` : '[REVISADO]';
  await expect(task).toContainText('[REVISADO]');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(task).not.toContainText('[REVISADO]');
  await expect(page.getByText('Cambios pendientes')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rehacer' }).click();
  await expect(task).toContainText('[REVISADO]');
  await mkdir(candidates, { recursive: true });
  const output = join(candidates, 'proceso-revisado.bpmn');
  const xml = await download(page, 'bpmn', output);
  expect((await taskName(page, xml, activity.id)) === expected).toBe(true);
  await compare(original, output, 'comparacion-revisado.txt', ['--expect-name', activity.id, expected]);
});

test('TEST-05 · round-trip del BPMN real sin cambios', async ({ page }) => {
  await openReal(page);
  await mkdir(candidates, { recursive: true });
  const output = join(candidates, 'proceso-sin-cambios.bpmn');
  await download(page, 'bpmn', output);
  await reimport(page, output);
  const replay = join(root, 'proceso-sin-cambios-reimportado.bpmn');
  await download(page, 'bpmn', replay);
  await compare(original, output, 'comparacion-sin-cambios.txt');
  await compare(original, replay, 'comparacion-sin-cambios-reimportado.txt');
});

test('TEST-07 · el .bpm real se rechaza en el editor y se inspecciona localmente', async ({ page }) => {
  test.skip(!native, 'Usa el archivo nativo en Modelos o configura AUTOMATIONHUB_PRIVATE_BPM.');
  const file = native!;
  await openEditor(page);
  await importByPicker(page, file);
  await expect(page.getByRole('alert')).toContainText('formato nativo de Bizagi');
  await expect(page.getByRole('alert')).toContainText('BPMN 2.0 (.bpmn)');
  await expect(shape(page, 'Task_Review')).toBeVisible();
  await mkdir(root, { recursive: true });
  const result = spawnSync(python, ['tools/inspect_bizagi.py', file, '--summary'], {
    encoding: 'utf8', env: { ...process.env, PYTHONUTF8: '1' }
  });
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('Paquetes XPDL 2.2 en Diagram.xml: 15.');
  await writeFile(join(root, 'inspeccion-bizagi.txt'), result.stdout, 'utf8');
});
