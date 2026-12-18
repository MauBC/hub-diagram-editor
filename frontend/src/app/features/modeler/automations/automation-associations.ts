import type BaseViewer from 'bpmn-js/lib/BaseViewer';
import type Modeling from 'bpmn-js/lib/features/modeling/Modeling';
import type ElementRegistry from 'diagram-js/lib/core/ElementRegistry';
import type Overlays from 'diagram-js/lib/features/overlays/Overlays';
import type { DiagramElement } from '../models/modeler.types';

export const AUTOMATION_NAMESPACE = 'https://automationhub.local/bpmn/automation/1.0';
const AUTOMATION_PROPERTY = 'automation:automationRef';
const OVERLAY_TYPE = 'automation-reference';
const ELIGIBLE_TYPES = ['Activity', 'Event', 'Gateway', 'DataObjectReference', 'DataStoreReference'];

export const automationModdleExtensions = {
  automation: {
    name: 'AutomationHub',
    uri: AUTOMATION_NAMESPACE,
    prefix: 'automation',
    types: [{
      name: 'AutomationAssociation',
      extends: ['bpmn:BaseElement'],
      properties: [{ name: 'automationRef', type: 'String', isAttr: true }]
    }]
  }
};

export interface AssociatedFigure {
  id: string;
  name: string;
  automationId: string;
}

export function canAssociate(element?: DiagramElement): element is DiagramElement {
  return Boolean(element?.parent && ELIGIBLE_TYPES.some(type =>
    element.businessObject.$instanceOf(`bpmn:${type}`)));
}

export function automationReference(element?: DiagramElement): string | undefined {
  if (!canAssociate(element)) return undefined;
  return element.businessObject.get(AUTOMATION_PROPERTY) || undefined;
}

export function setAutomationReference(modeling: Modeling, element: DiagramElement, id?: string): void {
  if (!canAssociate(element) || automationReference(element) === id) return;
  // updateProperties also lays out external labels, even for metadata-only changes.
  modeling.updateModdleProperties(element, element.businessObject, { [AUTOMATION_PROPERTY]: id });
}

export function refreshAutomationOverlays(diagram: BaseViewer): AssociatedFigure[] {
  const overlays = diagram.get<Overlays>('overlays');
  overlays.remove({ type: OVERLAY_TYPE });
  const registry = diagram.get<ElementRegistry>('elementRegistry');
  const figures: AssociatedFigure[] = [];
  for (const element of registry.getAll() as DiagramElement[]) {
    if (element.labelTarget) continue;
    const automationId = automationReference(element);
    if (!automationId) continue;
    const marker = document.createElement('span');
    marker.className = 'automation-marker';
    marker.setAttribute('aria-hidden', 'true');
    overlays.add(element, OVERLAY_TYPE, {
      position: { top: -7, right: 2 },
      scale: { min: 0.8, max: 1.25 },
      html: marker
    });
    figures.push({ id: element.id, name: element.businessObject.name || element.id, automationId });
  }
  return figures;
}
