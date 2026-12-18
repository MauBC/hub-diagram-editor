import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { download, importByPicker, openEditor, shape } from './helpers';

const fixture = 'tests/fixtures/minimo.bpmn';

async function createShape(page: Page, label: string, x: number, y: number) {
  const shapes = page.locator('.djs-shape');
  const count = await shapes.count();
  await page.getByRole('button', { name: label, exact: true }).click();
  await page.mouse.move(x, y, { steps: 6 });
  await page.mouse.click(x, y);
  await expect(shapes).toHaveCount(count + 1);
  const id = await shapes.nth(count).getAttribute('data-element-id');
  if (!id) throw new Error('La figura añadida no tiene ID.');
  return id;
}

test('TEST-01 · crear alternativa BPMN, descargar BPMN y SVG y reimportar', async ({ page }, info) => {
  const browserErrors: string[] = [];
  const outgoing: string[] = [];
  page.on('pageerror', error => browserErrors.push(error.message));
  page.on('request', request => {
    if (!request.url().startsWith('http://127.0.0.1:4210/') && /^https?:/.test(request.url())) {
      outgoing.push(request.url());
    }
  });
  await openEditor(page);
  await expect(page.locator('.bjs-powered-by')).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Proceso nuevo' })).toBeVisible();
  await expect(shape(page, 'Start_New')).toBeVisible();

  // Drag the seed event left to make room for a branching process.
  const start = await shape(page, 'Start_New').boundingBox();
  if (!start) throw new Error('No se encontró el evento inicial.');
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(370, 490, { steps: 10 });
  await page.mouse.up();

  const task = await createShape(page, 'Tarea', 520, 490);
  const gateway = await createShape(page, 'Exclusiva', 690, 490);
  const yes = await createShape(page, 'Usuario', 865, 370);
  const no = await createShape(page, 'Servicio', 865, 610);
  const end = await createShape(page, 'Fin', 1050, 490);
  let connections = 0;
  for (const [source, target] of [
    ['Start_New', task], [task, gateway], [gateway, yes], [gateway, no], [yes, end], [no, end]
  ]) {
    await page.getByRole('button', { name: 'Secuencia', exact: true }).click();
    // diagram-js briefly traps the first click after completing a drag.
    const hint = page.locator('.canvas-hint');
    await expect(async () => {
      if ((await hint.innerText()).includes('origen')) await shape(page, source).click();
      await expect(hint).toContainText('Selecciona el destino', { timeout: 200 });
    }).toPass({ timeout: 2_000 });
    await shape(page, target).click();
    await expect(page.locator('.djs-connection')).toHaveCount(++connections);
  }
  await shape(page, yes).click();
  await shape(page, no).click({ modifiers: ['Shift'] });
  await page.getByRole('button', { name: 'Eliminar selección' }).click();
  await expect(shape(page, yes)).toHaveCount(0);
  await expect(shape(page, no)).toHaveCount(0);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('.djs-connection')).toHaveCount(6);
  await page.getByRole('button', { name: 'Comprobar' }).click();
  await expect(page.getByText('Referencias comprobadas')).toBeVisible();

  const bpmn = info.outputPath('flujo-rama.bpmn');
  expect(await download(page, 'bpmn', bpmn)).toContain('bpmn:exclusiveGateway');
  expect(await download(page, 'svg', info.outputPath('flujo-rama.svg'))).toContain('<svg');
  await importByPicker(page, bpmn);
  await expect(page.getByRole('heading', { name: 'flujo-rama' })).toBeVisible();
  await expect(page.locator('.djs-connection')).toHaveCount(6);
  expect(browserErrors).toEqual([]);
  expect(outgoing).toEqual([]);
});

test('Paleta BPMN · participantes, carril, mensaje, eventos y anotación', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Nuevo', exact: true }).click();
  await expect(shape(page, 'Start_New')).toBeVisible();
  await shape(page, 'Start_New').click();
  await page.getByRole('button', { name: 'Eliminar selección' }).click();
  const first = await createShape(page, 'Participante', 750, 345);
  const second = await createShape(page, 'Participante', 750, 675);
  await page.getByRole('button', { name: 'Mensaje', exact: true }).click();
  await shape(page, first).click();
  await shape(page, second).click();
  await expect(page.locator('.djs-connection')).toHaveCount(1);
  await shape(page, first).click();
  await page.getByRole('button', { name: 'Carril', exact: true }).click();
  await expect(page.getByLabel('Estadísticas del documento')).toContainText('2 Carriles');
  await createShape(page, 'Intermedio', 820, 330);
  await createShape(page, 'Paralela', 685, 330);
  await createShape(page, 'Subproceso', 790, 670);
  await createShape(page, 'Anotación', 1060, 550);
  await expect(page.getByLabel('Estadísticas del documento')).toContainText('1 Compuertas');
});

test('Importación por arrastre conserva extensión XML inerte', async ({ page }, info) => {
  await openEditor(page);
  const xml = await readFile(fixture, 'utf8');
  const files = await page.evaluateHandle(content => {
    const data = new DataTransfer();
    data.items.add(new File([content], 'arrastrado.bpmn', { type: 'application/xml' }));
    return data;
  }, xml);
  await page.locator('.stage').dispatchEvent('dragenter', { dataTransfer: files });
  await expect(page.getByText('Suelta un archivo BPMN')).toBeVisible();
  await page.locator('.stage').dispatchEvent('drop', { dataTransfer: files });
  await expect(shape(page, 'Task_Fixture')).toBeVisible();
  const exported = await download(page, 'bpmn', info.outputPath('extension.bpmn'));
  expect(exported).toContain('urn:automationhub:fixture');
  expect(exported).toContain('Sintético');
});

test('Propiedades editables y ajuste de zoom desde la interfaz', async ({ page }, info) => {
  await openEditor(page);
  await shape(page, 'Task_Review').click();
  await page.getByText('General', { exact: true }).click();
  const field = page.getByLabel('Nombre', { exact: true });
  await expect(field).toHaveValue('Revisar solicitud');
  await field.fill('Revisar formulario');
  await field.press('Tab');
  await expect(shape(page, 'Task_Review')).toContainText('Revisar formulario');
  const zoom = page.locator('.zoom-value');
  const initial = await zoom.innerText();
  await page.getByRole('button', { name: 'Acercar' }).click();
  await expect(zoom).not.toHaveText(initial);
  await page.getByRole('button', { name: 'Ajustar al lienzo' }).click();
  await expect(zoom).toHaveText(initial);
  expect(await download(page, 'bpmn', info.outputPath('propiedades.bpmn'))).toContain('name="Revisar formulario"');
});

test('TEST-08 · errores controlados conservan selección, edición e historial', async ({ page }) => {
  await openEditor(page);
  await shape(page, 'Task_Review').click();
  await page.getByRole('button', { name: 'Reglas', exact: true }).click();
  await page.getByRole('button', { name: 'Aplicar regla' }).click();
  await expect(page.getByText('Cambios pendientes')).toBeVisible();
  const valid = await readFile(fixture, 'utf8');
  const noDi = valid.replace(/<bpmndi:BPMNDiagram[\s\S]*?<\/bpmndi:BPMNDiagram>/, '');
  const input = page.getByLabel('Archivo BPMN');
  for (const [name, xml, message] of [
    ['malformado.bpmn', '<definitions>', 'XML inválido'],
    ['vacio.bpmn', '', 'está vacío'],
    ['otro.txt', valid, 'extensión .bpmn'],
    ['sin-di.bpmn', noDi, 'Falta información gráfica'],
    ['referencia.bpmn', valid.replace('targetRef="Task_Fixture"', 'targetRef="NoExiste"'), 'referencia inexistente'],
    ['dtd.bpmn', valid.replace('<bpmn:definitions', '<!DOCTYPE definitions><bpmn:definitions'), 'declaración DTD']
  ]) {
    await input.setInputFiles({ name, mimeType: 'application/xml', buffer: Buffer.from(xml) });
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(shape(page, 'Task_Review')).toContainText('[REVISADO]');
    await expect(page.getByRole('button', { name: 'Deshacer' })).toBeEnabled();
  }

  const decline = page.waitForEvent('dialog').then(dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Nuevo', exact: true }).click();
  await decline;
  await expect(shape(page, 'Task_Review')).toBeVisible();
  const accept = page.waitForEvent('dialog').then(dialog => dialog.accept());
  await page.getByRole('button', { name: 'Nuevo', exact: true }).click();
  await accept;
  await expect(shape(page, 'Start_New')).toBeVisible();
});
