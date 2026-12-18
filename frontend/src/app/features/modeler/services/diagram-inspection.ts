import type Modeler from 'bpmn-js/lib/Modeler';
import { ZERO_STATS, type DiagramStats } from '../models/modeler.types';

interface SemanticElement {
  $instanceOf(type: string): boolean;
  $descriptor: {
    properties: { name: keyof SemanticElement; isReference?: boolean; isAttr?: boolean; isMany?: boolean; type: string }[];
  };
}

const LITERAL_TYPES = new Set(['String', 'Boolean', 'Integer', 'Real']);

export function inspectDiagram(modeler: Modeler): DiagramStats {
  const totals = { ...ZERO_STATS };
  const pending: SemanticElement[] = [modeler.getDefinitions()];
  while (pending.length) {
    const element = pending.pop();
    if (!element?.$instanceOf) continue;
    if (element.$instanceOf('bpmn:Activity')) totals.activities++;
    if (element.$instanceOf('bpmn:Event')) totals.events++;
    if (element.$instanceOf('bpmn:Gateway')) totals.gateways++;
    if (element.$instanceOf('bpmn:Participant')) totals.participants++;
    if (element.$instanceOf('bpmn:Lane')) totals.lanes++;
    if (['SequenceFlow', 'MessageFlow', 'Association', 'DataAssociation'].some(type =>
      element.$instanceOf(`bpmn:${type}`))) totals.connections++;

    for (const property of element.$descriptor.properties) {
      if (property.isReference || property.isAttr || LITERAL_TYPES.has(property.type)) continue;
      const child = element[property.name] as unknown;
      if (property.isMany && Array.isArray(child)) {
        for (const item of child) pending.push(item);
      } else if (child) {
        pending.push(child as SemanticElement);
      }
    }
  }
  return totals;
}
