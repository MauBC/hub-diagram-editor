import type { PaletteEntry } from './modeler.types';

export const PALETTE: { name: string; entries: PaletteEntry[] }[] = [
  { name: 'Eventos', entries: [
    { label: 'Inicio', icon: 'start-event-none', type: 'bpmn:StartEvent' },
    { label: 'Intermedio', icon: 'intermediate-event-none', type: 'bpmn:IntermediateThrowEvent' },
    { label: 'Fin', icon: 'end-event-none', type: 'bpmn:EndEvent' }
  ] },
  { name: 'Actividades', entries: [
    { label: 'Tarea', icon: 'task', type: 'bpmn:Task' },
    { label: 'Usuario', icon: 'user-task', type: 'bpmn:UserTask' },
    { label: 'Servicio', icon: 'service-task', type: 'bpmn:ServiceTask' },
    { label: 'Subproceso', icon: 'subprocess-collapsed', type: 'bpmn:SubProcess' }
  ] },
  { name: 'Compuertas', entries: [
    { label: 'Exclusiva', icon: 'gateway-xor', type: 'bpmn:ExclusiveGateway' },
    { label: 'Paralela', icon: 'gateway-parallel', type: 'bpmn:ParallelGateway' }
  ] },
  { name: 'Organización', entries: [
    { label: 'Participante', icon: 'participant', type: 'bpmn:Participant' },
    { label: 'Carril', icon: 'lane', type: 'bpmn:Lane', action: 'lane' },
    { label: 'Anotación', icon: 'text-annotation', type: 'bpmn:TextAnnotation' }
  ] },
  { name: 'Conexiones', entries: [
    { label: 'Secuencia', icon: 'connection', type: 'bpmn:SequenceFlow', action: 'connect' },
    { label: 'Mensaje', icon: 'connection-multi', type: 'bpmn:MessageFlow', action: 'connect' }
  ] }
];
