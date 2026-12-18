import type Modeling from 'bpmn-js/lib/features/modeling/Modeling';
import type { ActivityDetails, DiagramElement } from '../models/modeler.types';

const PREFIX = '[REVISADO]';

export function readActivity(element?: DiagramElement): ActivityDetails | undefined {
  const object = element?.businessObject;
  if (!object?.$instanceOf('bpmn:Activity')) return undefined;
  return { id: object.id, type: object.$type, name: object.name };
}

export function markReviewed(modeling: Modeling, element: DiagramElement): boolean {
  const activity = readActivity(element);
  if (!activity || activity.name?.startsWith(PREFIX)) return false;
  const name = activity.name ? `${PREFIX} ${activity.name}` : PREFIX;
  modeling.updateProperties(element, { name });
  return true;
}
