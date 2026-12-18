import { existsSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';

export function findPrivateModel(extension: '.bpmn' | '.bpm'): string | undefined {
  const variable = extension === '.bpmn' ? 'AUTOMATIONHUB_PRIVATE_BPMN' : 'AUTOMATIONHUB_PRIVATE_BPM';
  const configured = process.env[variable];
  if (configured) {
    if (extname(configured).toLowerCase() !== extension || !existsSync(configured) || !statSync(configured).isFile()) {
      throw new Error(`${variable} debe apuntar a un archivo existente ${extension}.`);
    }
    return configured;
  }

  const directory = 'Modelos';
  if (!existsSync(directory)) return undefined;
  const candidates = readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isFile() && extname(entry.name).toLowerCase() === extension);
  return candidates.length === 1 ? join(directory, candidates[0].name) : undefined;
}
