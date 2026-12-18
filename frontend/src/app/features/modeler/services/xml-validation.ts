const BPMN = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const BPMNDI = 'http://www.omg.org/spec/BPMN/20100524/DI';
const ENDPOINTS = new Set(['sequenceFlow', 'messageFlow', 'association']);
const BPMN_REFS = new Set([
  'sourceRef', 'targetRef', 'processRef', 'attachedToRef', 'dataObjectRef',
  'dataStoreRef', 'messageRef', 'signalRef', 'errorRef', 'escalationRef', 'default'
]);
const CHILD_REFS = new Set(['incoming', 'outgoing', 'flowNodeRef', 'sourceRef', 'targetRef']);
const DI_REFS = new Set(['bpmnElement', 'sourceElement', 'targetElement']);

export function parseBpmn(xml: string): XMLDocument {
  if (!xml.trim()) throw new Error('El archivo está vacío.');
  if (/<!\s*(DOCTYPE|ENTITY)\b/i.test(xml)) {
    throw new Error('El XML contiene una declaración DTD o de entidades.');
  }
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const root = document.documentElement;
  if (document.getElementsByTagNameNS('*', 'parsererror').length) {
    throw new Error('El archivo contiene XML inválido. Revisa su sintaxis.');
  }
  if (root.namespaceURI !== BPMN || root.localName !== 'definitions') {
    throw new Error('El archivo debe contener definiciones XML BPMN 2.0.');
  }
  if (!Array.from(root.getElementsByTagNameNS(BPMNDI, 'BPMNDiagram')).some(diagram =>
    diagram.parentElement === root && Array.from(diagram.children).some(plane =>
      plane.namespaceURI === BPMNDI && plane.localName === 'BPMNPlane' && plane.hasAttribute('bpmnElement'))
  )) {
    throw new Error('Falta información gráfica BPMN DI (BPMNDiagram y BPMNPlane).');
  }
  return document;
}

export function checkReferences(document: XMLDocument): string[] {
  const issues: string[] = [];
  const root = document.documentElement;
  const elements = Array.from(root.getElementsByTagName('*'));
  elements.unshift(root);
  const ids = new Set<string>();
  for (const el of elements) {
    if (el.namespaceURI !== BPMN && el.namespaceURI !== BPMNDI) continue;
    const id = el.getAttribute('id');
    if (!id) continue;
    if (ids.has(id)) issues.push(`ID duplicado: ${id}.`);
    ids.add(id);
  }

  const check = (element: Element, key: string, value: string) => {
    const ref = value.trim();
    const sep = ref.indexOf(':');
    const prefix = sep < 0 ? null : ref.slice(0, sep);
    const id = ref.slice(sep + 1);
    const namespace = prefix ? element.lookupNamespaceURI(prefix) : null;
    // A qualified external reference needs its own definitions document.
    if (namespace && namespace !== root.getAttribute('targetNamespace') && namespace !== BPMN && namespace !== BPMNDI) return;
    if ((prefix && !namespace) || !ids.has(id)) {
      issues.push(`${element.getAttribute('id') ?? element.localName}: referencia inexistente en ${key} (${ref}).`);
    }
  };

  for (const el of elements) {
    const isModel = el.namespaceURI === BPMN;
    if (!isModel && el.namespaceURI !== BPMNDI) continue;
    const refs = isModel ? BPMN_REFS : DI_REFS;
    for (const attr of Array.from(el.attributes)) {
      if (!attr.namespaceURI && refs.has(attr.name)) check(el, attr.name, attr.value);
    }
    if (isModel && CHILD_REFS.has(el.localName)) check(el, el.localName, el.textContent ?? '');
    if (isModel && ENDPOINTS.has(el.localName)) {
      for (const key of ['sourceRef', 'targetRef']) {
        if (!el.hasAttribute(key)) issues.push(`${el.getAttribute('id') ?? el.localName}: falta ${key}.`);
      }
    }
  }
  return issues;
}
