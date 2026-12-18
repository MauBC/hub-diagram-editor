"""Compare BPMN and DI by QName, ID, attributes, text and containment."""

import argparse
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from pathlib import Path
import sys
from xml.etree import ElementTree as ET

if __package__:
    from .safe_xml import output_report, read_xml
else:
    from safe_xml import output_report, read_xml


MODEL = "http://www.omg.org/spec/BPMN/20100524/MODEL"
AUTOMATION_REF = "{https://automationhub.local/bpmn/automation/1.0}automationRef"
DIAGRAM = "http://www.omg.org/spec/BPMN/20100524/DI"
DC = "http://www.omg.org/spec/DD/20100524/DC"
DI = "http://www.omg.org/spec/DD/20100524/DI"
XSI = "http://www.w3.org/2001/XMLSchema-instance"
STANDARD = {MODEL, DIAGRAM, DC, DI}
QNAME_ATTRS = {
    "sourceRef", "targetRef", "processRef", "bpmnElement", "sourceElement", "targetElement",
    "default", "attachedToRef", "eventDefinitionRef", "dataObjectRef", "dataStoreRef", "messageRef",
    "signalRef", "errorRef", "escalationRef", "calledElement", "operationRef", "itemSubjectRef",
    "interfaceRef", "categoryValueRef", "itemRef", "structureRef", "activityRef"
}
REFERENCE_TEXT = {"incoming", "outgoing", "flowNodeRef", "sourceRef", "targetRef"}
COORDS = {"x", "y", "width", "height"}


def qname(tag):
    if tag.startswith("{"):
        return tuple(tag[1:].split("}", 1))
    return "", tag


def normalize_reference(value, ns, target_namespace, *, type_value=False):
    prefix, sep, local = value.strip().partition(":")
    if sep and prefix in ns:
        namespace = ns[prefix]
        if namespace == target_namespace and not type_value:
            return local
        return f"{{{namespace}}}{local}"
    if not sep and type_value and ns.get(""):
        return f"{{{ns['']}}}{prefix}"
    return value.strip()


def normalize_attributes(el, ns, target_namespace):
    namespace, _ = qname(el.tag)
    attrs = {}
    for key, value in el.attrib.items():
        if key == f"{{{XSI}}}type":
            value = normalize_reference(value, ns, target_namespace, type_value=True)
        elif namespace in STANDARD and key in QNAME_ATTRS:
            value = normalize_reference(value, ns, target_namespace)
        elif namespace in {DC, DI} and key in COORDS:
            try:
                value = Decimal(value)
            except InvalidOperation:
                pass
        attrs[key] = value
    return attrs


def node_text(el, ns, target_namespace):
    if el.text is None:
        return ""
    namespace, local = qname(el.tag)
    if namespace == MODEL and local in REFERENCE_TEXT:
        return normalize_reference(el.text, ns, target_namespace)
    if len(el) and not el.text.strip():
        return ""
    if namespace in STANDARD and local not in {"text", "documentation", "conditionExpression", "script"}:
        return el.text.strip()
    return el.text


def child_key(parent, child, occurrence):
    namespace, local = qname(child.tag)
    # In extensions, keep sibling order, even when a foreign element has an ID.
    extension_content = qname(parent.tag)[0] not in STANDARD or parent.tag == f"{{{MODEL}}}extensionElements"
    if extension_content:
        return f"{child.tag}[posición {occurrence[None]}]"
    if namespace in STANDARD and child.get("id"):
        return f"{child.tag}#{child.get('id')}"
    return f"{child.tag}[{occurrence[child.tag]}]"


def snapshot(root, scopes):
    result = {}
    ids = {}
    counts = Counter()
    target = root.get("targetNamespace")

    def visit(el, path):
        identifier = el.get("id")
        namespace, _ = qname(el.tag)
        if identifier and namespace in STANDARD:
            if identifier in ids:
                raise ValueError(f"ID duplicado: {identifier}")
            ids[identifier] = el
        ns = scopes.get(el, {})
        result[path] = (
            normalize_attributes(el, ns, target),
            node_text(el, ns, target),
            el.tail if el.tail and el.tail.strip() else "",
        )
        counts[el.tag] += 1
        occurrence = defaultdict(int)
        for child in el:
            if (child.tag == f"{{{DIAGRAM}}}BPMNLabel" and not child.attrib and not len(child)
                    and not (child.text or "").strip() and not (child.tail or "").strip()):
                counts["(BPMNLabel vacío)"] += 1
                continue
            occurrence[child.tag] += 1
            occurrence[None] += 1
            key = child_key(el, child, occurrence)
            visit(child, (*path, key))

    visit(root, (root.tag,))
    return result, ids, counts


def compact(path):
    return " / ".join(qname(part)[1] if qname(part)[0] in STANDARD else part for part in path)


def describe(left, right, counts_left, counts_right):
    report = [
        "AutomationHub-TEST | Comparación de BPMN",
        "Ámbito: estructura, IDs, atributos, referencias, texto y BPMN DI.",
        "Se ignoran prefijos XML, orden de atributos y sangría entre elementos.",
        "Las coordenadas se comparan numéricamente. Los waypoints mantienen",
        "su orden. Los hijos BPMN y DI con ID se comparan por identidad en su",
        "contenedor. Los hijos sin ID y el contenido de extensiones mantienen",
        "su orden relativo en cada grupo. Los comentarios XML quedan fuera.",
        "Las etiquetas DI vacías sin atributos ni geometría se cuentan aparte.",
        "",
    ]
    for tag in sorted(counts_left.keys() | counts_right.keys()):
        namespace, local = qname(tag)
        if namespace not in STANDARD or local in {
            "sequenceFlow", "messageFlow", "participant", "lane", "BPMNShape", "BPMNEdge",
            "BPMNDiagram", "Bounds", "waypoint", "extensionElements"
        } or counts_left[tag] != counts_right[tag]:
            report.append(f"{local} ({namespace or 'sin namespace'}): {counts_left[tag]} → {counts_right[tag]}")

    differences = []
    for key in sorted(left.keys() - right.keys()):
        differences.append(f"Eliminado: {compact(key)}")
    for key in sorted(right.keys() - left.keys()):
        differences.append(f"Añadido: {compact(key)}")
    for key in sorted(left.keys() & right.keys()):
        left_attrs, left_text, left_tail = left[key]
        right_attrs, right_text, right_tail = right[key]
        for attr in sorted(left_attrs.keys() | right_attrs.keys()):
            if left_attrs.get(attr) != right_attrs.get(attr):
                differences.append(
                    f"{compact(key)} @{attr}: {left_attrs.get(attr)!r} → {right_attrs.get(attr)!r}"
                )
        if (left_text, left_tail) != (right_text, right_tail):
            differences.append(f"{compact(key)} texto: {(left_text, left_tail)!r} → {(right_text, right_tail)!r}")
    report.extend(["", f"Diferencias inesperadas: {len(differences)}.", *differences])
    return report, len(differences)


def compare(original, exported, expected_names, expected_automations=()):
    root_left, scope_left = read_xml(original, track_namespaces=True)
    root_right, scope_right = read_xml(exported, track_namespaces=True)
    if any(root.tag != f"{{{MODEL}}}definitions" for root in (root_left, root_right)):
        raise ValueError("Ambos documentos deben ser XML BPMN 2.0.")
    left, ids_left, counts_left = snapshot(root_left, scope_left)
    right, ids_right, counts_right = snapshot(root_right, scope_right)
    accepted = []
    seen = set()
    changes = [(identifier, "name", value) for identifier, value in expected_names]
    changes.extend((identifier, AUTOMATION_REF, value) for identifier, value in expected_automations)
    for identifier, attribute, expected in changes:
        key = (identifier, attribute)
        if key in seen:
            raise ValueError("Un cambio esperado se indicó dos veces.")
        seen.add(key)
        initial = ids_left.get(identifier)
        if initial is None or identifier not in ids_right:
            raise ValueError(f"No se encontró el ID esperado en ambos documentos: {identifier}.")
        previous = initial.get(attribute)
        if previous == expected:
            raise ValueError(f"El atributo {attribute} ya tenía el valor esperado en {identifier}.")
        initial.set(attribute, expected)
        accepted.append((identifier, attribute, previous, expected))
    if accepted:
        left, _, _ = snapshot(root_left, scope_left)

    report, count = describe(left, right, counts_left, counts_right)
    if accepted:
        report.extend(["", "Cambios esperados (incidencias en la comparación si no coinciden)"])
        report.extend(
            f"{identifier} @{attribute}: {previous!r} → {expected!r}"
            for identifier, attribute, previous, expected in accepted
        )
    return report, count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("original", type=Path)
    parser.add_argument("exportado", type=Path)
    parser.add_argument("--expect-name", nargs=2, action="append", default=[], metavar=("ID", "NOMBRE"))
    parser.add_argument("--expect-automation", nargs=2, action="append", default=[], metavar=("ID", "AUTOMATIZACION"))
    parser.add_argument("--output", type=Path, help="Crear informe en una ruta que aún no exista.")
    args = parser.parse_args()
    try:
        report, count = compare(args.original, args.exportado, args.expect_name, args.expect_automation)
        output_report(report, args.output)
    except (ET.ParseError, OSError, ValueError) as error:
        print(f"Comparación interrumpida: {error}", file=sys.stderr)
        return 2
    return 1 if count else 0


if __name__ == "__main__":
    sys.exit(main())
