const es: Record<string, string> = {
  'Process': 'Proceso',
  'Participant': 'Participante',
  'Lane': 'Carril',
  'Task': 'Tarea',
  'User Task': 'Tarea de usuario',
  'Service Task': 'Tarea de servicio',
  'Receive Task': 'Tarea de recepción',
  'Sub Process': 'Subproceso',
  'Start Event': 'Evento de inicio',
  'End Event': 'Evento de fin',
  'Exclusive Gateway': 'Compuerta exclusiva',
  'Parallel Gateway': 'Compuerta paralela',
  'Sequence Flow': 'Flujo de secuencia',
  'Message Flow': 'Flujo de mensaje',
  'Text Annotation': 'Anotación de texto',
  'Documentation': 'Documentación',
  'Element documentation': 'Documentación del elemento',
  'Process documentation': 'Documentación del proceso',
  'Name': 'Nombre',
  'Process name': 'Nombre del proceso',
  'Process ID': 'ID del proceso',
  'Participant ID': 'ID del participante',
  'Executable': 'Ejecutable',
  'Compensation': 'Compensación',
  'Message': 'Mensaje',
  'Signal': 'Señal',
  'Link': 'Enlace',
  'Escalation': 'Escalación',
  'Timer': 'Temporizador',
  'Multi-instance': 'Instancias múltiples',
  'Completion': 'Finalización',
  'Select an element to edit its properties.': 'Selecciona un elemento para editar sus propiedades.',
  'Multiple elements are selected. Select a single element to edit its properties.':
    'Hay varios elementos seleccionados. Selecciona uno para editar sus propiedades.',
  'ID must not be empty.': 'El ID es obligatorio.',
  'ID must be unique.': 'El ID debe ser único.',
  'ID must not contain spaces.': 'El ID no puede contener espacios.',
  'ID must not contain prefix.': 'El ID no puede contener un prefijo.',
  'ID must be a valid QName.': 'El ID debe ser un QName válido.'
};

export function translate(template: string, replacements: Record<string, string> = {}): string {
  return (Object.hasOwn(es, template) ? es[template] : template)
    .replace(/{([^}]+)}/g, (token, key: string) => replacements[key] ?? token);
}
