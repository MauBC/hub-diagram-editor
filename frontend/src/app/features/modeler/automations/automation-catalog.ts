import { inject, Injectable, InjectionToken } from '@angular/core';

export interface AutomationDocument {
  readonly title: string;
  readonly kind: string;
}

export interface Automation {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  readonly description: string;
  readonly category: string;
  readonly status: 'Activa' | 'En revisión' | 'Piloto';
  readonly version: string;
  readonly technology: string;
  readonly functionalOwner: string;
  readonly technicalOwner: string;
  readonly area: string;
  readonly documents: readonly AutomationDocument[];
  readonly updatedOn: string;
}

export interface AutomationCatalog {
  search(query: string): Promise<readonly Automation[]>;
  getById(id: string): Promise<Automation | undefined>;
}

const DEMO_CATALOG: readonly Automation[] = [
  {
    id: 'AUTO-PDF', name: 'Extracción de documentos PDF',
    summary: 'Obtiene campos de documentos operativos.',
    description: 'Lee lotes de documentos de recepción y convierte sus campos principales en registros para revisión. Deriva los documentos incompletos a una cola de control.',
    category: 'Procesamiento documental', status: 'Activa', version: '2.1.0', technology: 'Python · OCR · JSON',
    functionalOwner: 'Elena Pérez (demo)', technicalOwner: 'Diego Salas (demo)', area: 'Operaciones documentales',
    documents: [{ title: 'Ficha de extracción', kind: 'Especificación' }, { title: 'Guía de excepciones OCR', kind: 'Guía' }],
    updatedOn: '2026-11-06'
  },
  {
    id: 'AUTO-FACTURAS', name: 'Validación de facturas',
    summary: 'Contrasta importes y referencias con la orden de compra.',
    description: 'Verifica que las facturas cumplan reglas de formato, moneda e importe. Registra las discrepancias para revisión por el equipo de cuentas por pagar.',
    category: 'Control financiero', status: 'Activa', version: '1.4.0', technology: 'TypeScript · API de compras',
    functionalOwner: 'Valeria Rojas (demo)', technicalOwner: 'Mateo Ruiz (demo)', area: 'Cuentas por pagar',
    documents: [{ title: 'Matriz de reglas de facturación', kind: 'Especificación' }], updatedOn: '2026-11-12'
  },
  {
    id: 'AUTO-ERP', name: 'Registro automático en ERP',
    summary: 'Crea asientos operativos a partir de datos aprobados.',
    description: 'Prepara el registro, comprueba el identificador de operación y remite la información al ERP. Retiene las operaciones rechazadas para revisión.',
    category: 'Integración de sistemas', status: 'Piloto', version: '0.9.0', technology: 'REST · Adaptador ERP',
    functionalOwner: 'Lucía Campo (demo)', technicalOwner: 'Andrés Vega (demo)', area: 'Contabilidad operativa',
    documents: [{ title: 'Contrato de integración ERP', kind: 'Especificación' }], updatedOn: '2026-11-19'
  },
  {
    id: 'AUTO-REPORTES', name: 'Generación de reportes',
    summary: 'Consolida indicadores operativos para el cierre.',
    description: 'Agrupa los datos por fecha, área y estado. Genera una salida tabular para revisión durante el cierre operativo.',
    category: 'Analítica', status: 'En revisión', version: '1.2.0', technology: 'Python · SQL · XLSX',
    functionalOwner: 'Pablo Torres (demo)', technicalOwner: 'Nora Cruz (demo)', area: 'Control de gestión',
    documents: [{ title: 'Diccionario de indicadores', kind: 'Referencia' }], updatedOn: '2026-12-01'
  },
  {
    id: 'AUTO-AVISOS', name: 'Envío automático de notificaciones',
    summary: 'Informa sobre cambios de estado o incidencias.',
    description: 'Selecciona la plantilla de comunicación adecuada para el evento y entrega el aviso a los destinatarios configurados.',
    category: 'Comunicaciones', status: 'Activa', version: '1.0.3', technology: 'TypeScript · Cola de mensajes',
    functionalOwner: 'Sara Gil (demo)', technicalOwner: 'Iván Prieto (demo)', area: 'Mesa de servicios',
    documents: [{ title: 'Catálogo de plantillas de aviso', kind: 'Referencia' }], updatedOn: '2026-12-04'
  }
];

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

@Injectable({ providedIn: 'root' })
export class AutomationCatalogService implements AutomationCatalog {
  async search(query: string): Promise<readonly Automation[]> {
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
    return DEMO_CATALOG.filter(item => {
      const searchable = normalize(`${item.id} ${item.name} ${item.summary} ${item.category} ${item.area}`);
      return terms.every(term => searchable.includes(term));
    });
  }

  async getById(id: string): Promise<Automation | undefined> {
    return DEMO_CATALOG.find(item => item.id === id);
  }
}

export const AUTOMATION_CATALOG = new InjectionToken<AutomationCatalog>('AutomationCatalog', {
  providedIn: 'root',
  factory: () => inject(AutomationCatalogService)
});
