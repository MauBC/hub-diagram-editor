import { expect, test } from '@playwright/test';
import { AUTOMATION_NAMESPACE } from '../../frontend/src/app/features/modeler/automations/automation-associations';
import { download, importByPicker, openEditor, shape } from './helpers';

const taskId = 'Task_Review';

test('AUTO-01 · catálogo, búsqueda, asociación, cambio, eliminación y round-trip', async ({ page }, info) => {
  await openEditor(page);
  await shape(page, taskId).click();
  const inspector = page.getByRole('region', { name: 'Automatización asociada' });
  await expect(inspector).toBeVisible();
  const choice = page.getByRole('combobox', { name: 'Automatización', exact: true });
  await expect(choice.locator('option')).toHaveCount(6);
  const search = page.getByRole('searchbox', { name: 'Buscar en el catálogo' });
  await search.fill('extraccion PDF');
  await expect(choice.locator('option')).toHaveCount(2);
  await expect(choice.locator('option:checked')).toHaveText('Seleccionar');
  await choice.selectOption('AUTO-PDF');
  await page.getByRole('button', { name: 'Asociar', exact: true }).click();
  await expect(inspector.getByText('AUTO-PDF', { exact: true })).toBeVisible();
  const marker = page.locator('.editor-viewport .automation-marker');
  await expect(marker).toHaveCount(1);
  const taskBounds = await shape(page, taskId).boundingBox();
  const markerBefore = await marker.boundingBox();
  if (!taskBounds || !markerBefore) throw new Error('No se encontró la figura asociada.');
  const start = { x: taskBounds.x + taskBounds.width / 2, y: taskBounds.y + taskBounds.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 20, start.y - 75, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await marker.boundingBox())?.y ?? 0).toBeLessThan(markerBefore.y - 40);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect.poll(async () => Math.abs((await marker.boundingBox())!.y - markerBefore.y)).toBeLessThan(1);

  await search.fill('ningún resultado automático');
  await expect(inspector.getByText('No hay automatizaciones que coincidan.')).toBeVisible();
  await search.fill('facturas');
  await choice.selectOption('AUTO-FACTURAS');
  await page.getByRole('button', { name: 'Confirmar cambio' }).click();
  await expect(inspector.getByText('AUTO-FACTURAS', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(inspector.getByText('AUTO-PDF', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Rehacer' }).click();
  await expect(inspector.getByText('AUTO-FACTURAS', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Quitar asociación' }).click();
  await expect(inspector.getByText('Sin automatización asociada.')).toBeVisible();
  await expect(marker).toHaveCount(0);
  const removed = await download(page, 'bpmn', info.outputPath('sin-asociacion.bpmn'));
  expect(removed).not.toContain('automationRef');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(marker).toHaveCount(1);
  const file = info.outputPath('con-asociacion.bpmn');
  const exported = await download(page, 'bpmn', file);
  const stored = await page.evaluate(({ xml, ns, id }) => {
    const document = new DOMParser().parseFromString(xml, 'application/xml');
    const element = document.getElementById(id);
    return { type: element?.localName, reference: element?.getAttributeNS(ns, 'automationRef') };
  }, { xml: exported, ns: AUTOMATION_NAMESPACE, id: taskId });
  expect(stored).toEqual({ type: 'userTask', reference: 'AUTO-FACTURAS' });
  expect(exported).not.toContain('Valeria Rojas');
  expect(exported).not.toContain('Matriz de reglas de facturación');
  await importByPicker(page, file);
  await expect(page.getByRole('heading', { name: 'con-asociacion', exact: true })).toBeVisible();
  await expect(marker).toHaveCount(1);
  await shape(page, taskId).click();
  await expect(inspector.getByText('AUTO-FACTURAS', { exact: true })).toBeVisible();
});

test('AUTO-01 · visor de solo lectura, ficha accesible e historial intacto', async ({ page }) => {
  await openEditor(page);
  await shape(page, taskId).click();
  await page.getByRole('combobox', { name: 'Automatización', exact: true }).selectOption('AUTO-PDF');
  await page.getByRole('button', { name: 'Asociar', exact: true }).click();
  await expect(page.getByText('Cambios pendientes')).toBeVisible();

  const view = page.getByRole('button', { name: 'Modo vista' });
  await view.click();
  await expect(view).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.editor-viewport')).toHaveCount(0);
  await expect(page.locator('.viewer-viewport .automation-marker')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Eliminar selección' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Propiedades' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tarea', exact: true })).toHaveCount(0);
  await expect(page.getByText('Cambios pendientes')).toBeVisible();

  const unchanged = shape(page, 'Task_Approve');
  const transform = await unchanged.getAttribute('transform');
  await unchanged.dblclick();
  const bounds = await unchanged.boundingBox();
  if (!bounds) throw new Error('No se encontró la figura de control.');
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 - 80, bounds.y + bounds.height / 2 - 60, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.press('Delete');
  await page.keyboard.press('Control+z');
  await expect(unchanged).toHaveAttribute('transform', transform ?? '');
  await expect(page.locator('.djs-direct-editing-content, .djs-context-pad')).toHaveCount(0);

  const zoom = await page.locator('.zoom-value').innerText();
  await page.getByRole('button', { name: 'Acercar' }).click();
  await expect(page.locator('.zoom-value')).not.toHaveText(zoom);
  await expect(page.locator('.viewer-viewport .automation-marker')).toBeVisible();
  await page.getByRole('button', { name: 'Ajustar al lienzo' }).click();
  await shape(page, taskId).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Extracción de documentos PDF' })).toBeVisible();
  for (const details of [
    'AUTO-PDF', 'Activa', 'Versión 2.1.0', 'Python · OCR · JSON', 'Elena Pérez (demo)',
    'Diego Salas (demo)', 'Operaciones documentales', 'Ficha de extracción', '2026-11-06'
  ]) {
    await expect(dialog).toContainText(details);
  }
  const close = dialog.getByRole('button', { name: 'Cerrar ficha' });
  await expect(close).toBeFocused();
  await expect(dialog.getByRole('link')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  const listEntry = page.getByRole('button', { name: /Revisar solicitud AUTO-PDF/ });
  await listEntry.focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(listEntry).toBeFocused();

  await page.getByRole('button', { name: 'Modo edición' }).click();
  await expect(page.locator('.viewer-viewport')).toHaveCount(0);
  await expect(page.locator('.editor-viewport .automation-marker')).toBeVisible();
  await expect(page.getByText('Cambios pendientes')).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.locator('.automation-marker')).toHaveCount(0);
  await expect(page.getByText('Cambios pendientes')).toHaveCount(0);
  await page.getByRole('button', { name: 'Rehacer' }).click();
  await expect(page.locator('.automation-marker')).toHaveCount(1);
});
