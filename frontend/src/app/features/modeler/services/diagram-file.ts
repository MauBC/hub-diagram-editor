import type Modeler from 'bpmn-js/lib/Modeler';
import { checkReferences, parseBpmn } from './xml-validation';

const MAX_FILE_BYTES = 16 * 1024 * 1024;

export async function readBpmn(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.bpm')) {
    throw new Error('El archivo .bpm es un formato nativo de Bizagi. Abre el modelo en Bizagi Modeler y expórtalo como BPMN 2.0 (.bpmn).');
  }
  if (!name.endsWith('.bpmn')) throw new Error('Selecciona un archivo con extensión .bpmn.');
  if (file.size > MAX_FILE_BYTES) throw new Error('El archivo supera el límite local de 16 MiB.');

  const bytes = new Uint8Array(await file.arrayBuffer());
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
    : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
  let xml: string;
  try {
    xml = new TextDecoder(encoding, { fatal: true }).decode(bytes);
  } catch {
    throw new Error('El archivo debe usar UTF-8 o UTF-16 con marca de orden de bytes.');
  }
  const checks = checkReferences(parseBpmn(xml));
  if (checks.length) {
    const more = checks.length > 3 ? ` Hay ${checks.length} incidencias en total.` : '';
    throw new Error(checks.slice(0, 3).join(' ') + more);
  }
  return xml;
}

export async function serializeBpmn(modeler: Modeler): Promise<string> {
  const { xml } = await modeler.saveXML({ format: true });
  if (!xml) throw new Error('No se pudo generar el documento BPMN.');
  return xml;
}

export function downloadDocument(content: string, fileName: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}
