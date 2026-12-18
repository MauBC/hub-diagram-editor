import { expect, type Locator, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

export async function openEditor(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Exportar BPMN' })).toBeEnabled();
}

export function shape(page: Page, id: string): Locator {
  return page.locator(`.djs-shape[data-element-id="${id}"]`);
}

export async function download(page: Page, format: 'bpmn' | 'svg', to: string): Promise<string> {
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: format === 'bpmn' ? 'Exportar BPMN' : 'SVG', exact: true }).click();
  const file = await downloaded;
  expect(file.suggestedFilename().endsWith(`.${format}`)).toBe(true);
  await file.saveAs(to);
  return readFile(to, 'utf8');
}

export async function importByPicker(page: Page, file: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Importar', exact: true }).click();
  await (await chooser).setFiles(file);
}

export async function documentActivity(page: Page, xml: string): Promise<{ id: string; name: string }> {
  return page.evaluate(source => {
    const data = new DOMParser().parseFromString(source, 'application/xml');
    const task = data.getElementsByTagNameNS('http://www.omg.org/spec/BPMN/20100524/MODEL', 'serviceTask')[0];
    const id = task?.getAttribute('id');
    if (!id) throw new Error('No se encontró una tarea de servicio.');
    return { id, name: task.getAttribute('name') ?? '' };
  }, xml);
}

export async function taskName(page: Page, xml: string, id: string): Promise<string | null> {
  return page.evaluate(({ source, taskId }) => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    return Array.from(doc.getElementsByTagName('*'))
      .find(el => el.getAttribute('id') === taskId)?.getAttribute('name') ?? null;
  }, { source: xml, taskId: id });
}
