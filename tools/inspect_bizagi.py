"""Inspect one native Bizagi container without extracting any entries."""

import argparse
from collections import Counter
from io import BytesIO
from pathlib import Path, PurePosixPath
import sys
from xml.etree import ElementTree as ET
from zipfile import BadZipFile, ZipFile, is_zipfile

from safe_xml import MAX_XML_BYTES, output_report, parse_xml


XPDL = "http://www.wfmc.org/2009/XPDL2.2"
MAX_ARCHIVE_BYTES = 128 * 1024 * 1024
MAX_EXPANDED_BYTES = 128 * 1024 * 1024
MAX_DIAG_BYTES = 32 * 1024 * 1024
MAX_ENTRIES = 2_000
MAX_NESTED_DEPTH = 1


def base_name(name):
    return PurePosixPath(name.replace("\\", "/")).name


def suffix(name):
    return PurePosixPath(base_name(name)).suffix.casefold()


def split_tag(tag):
    if tag.startswith("{"):
        return tag[1:].split("}", 1)
    return "(sin namespace)", tag


class Budget:
    remaining_entries = MAX_ENTRIES
    remaining_bytes = MAX_EXPANDED_BYTES

    def entries(self, archive, depth):
        if depth > MAX_NESTED_DEPTH:
            raise ValueError("Se excedió la profundidad ZIP permitida.")
        entries = archive.infolist()
        self.remaining_entries -= len(entries)
        self.remaining_bytes -= sum(item.file_size for item in entries)
        if self.remaining_entries < 0 or self.remaining_bytes < 0:
            raise ValueError("Se excedió el límite acumulado de entradas o tamaño expandido.")
        return [item for item in entries if not item.is_dir()]

    @staticmethod
    def read(archive, item, limit):
        if item.file_size > limit:
            raise ValueError(f"Una entrada {suffix(item.filename)} supera el límite de lectura.")
        with archive.open(item) as stream:
            data = stream.read(limit + 1)
        if len(data) != item.file_size:
            raise ValueError("El tamaño leído difiere de la declaración ZIP.")
        return data


def inspect(path, summary):
    budget = Budget()
    inventory = []
    roots = Counter()
    namespaces = Counter()
    categories = Counter()
    nested_members = Counter()
    unreadable_xml = 0
    if path.stat().st_size > MAX_ARCHIVE_BYTES:
        raise ValueError("El contenedor supera 128 MiB.")
    with path.open("rb") as stream:
        if not is_zipfile(stream):
            raise ValueError("El archivo no es un contenedor ZIP.")
        with ZipFile(stream) as archive:
            outer = budget.entries(archive, 0)
            diagrams = 0
            xpdl_packages = 0

            def inspect_xml(container, item, diagram_xml=False):
                nonlocal unreadable_xml, xpdl_packages
                try:
                    root, _ = parse_xml(budget.read(container, item, MAX_XML_BYTES))
                except (ET.ParseError, ValueError):
                    unreadable_xml += 1
                    if not summary:
                        inventory.append(f"    XML rechazado: {item.filename!r}")
                    return
                namespace, local = split_tag(root.tag)
                # Summary mode keeps category totals and structural namespaces only.
                if not summary or diagram_xml:
                    roots[(namespace, local)] += 1
                    namespaces.update({split_tag(node.tag)[0] for node in root.iter()})
                if diagram_xml and root.tag == f"{{{XPDL}}}Package":
                    xpdl_packages += 1
                    categories.update(
                        split_tag(node.tag)[1] for node in root.iter()
                        if node.tag.startswith(f"{{{XPDL}}}")
                    )
                if not summary:
                    inventory.append(f"    raíz XML: {root.tag!r}")

            for item in outer:
                if not summary:
                    inventory.append(f"  {item.filename!r} ({item.file_size:,} bytes)")
                extension = suffix(item.filename)
                if extension == ".xml":
                    inspect_xml(archive, item)
                if extension != ".diag":
                    continue
                diagrams += 1
                data = BytesIO(budget.read(archive, item, MAX_DIAG_BYTES))
                if not is_zipfile(data):
                    raise ValueError("Una entrada .diag no es un ZIP válido.")
                with ZipFile(data) as nested:
                    for member in budget.entries(nested, 1):
                        name = base_name(member.filename)
                        nested_members[name if not summary or name in {
                            "Actions.xml", "BPSimData.xml", "BPSimDataResult.xml", "Diagram.xml",
                            "ExtendedAttributeValues.xml"
                        } else suffix(name) or "(sin extensión)"] += 1
                        if not summary:
                            inventory.append(f"    {member.filename!r} ({member.file_size:,} bytes)")
                        if suffix(name) == ".xml":
                            inspect_xml(nested, member, name.casefold() == "diagram.xml")

    def counts(title, values):
        return [title, *(f"  {key}: {value}" for key, value in sorted(values.items())), ""]

    outer_names = {base_name(item.filename).casefold() for item in outer}
    report = [
        "AutomationHub-TEST | Análisis del formato nativo de Bizagi",
        "",
        f"Contenedor ZIP verificado: {len(outer)} archivos y {diagrams} ZIP .diag.",
        f"Paquetes XPDL 2.2 en Diagram.xml: {xpdl_packages}.",
        f"XML rechazados por sintaxis o límites de lectura: {unreadable_xml}.",
        f"Metadatos de modelo, participantes y preferencias: "
        f"{', '.join(name for name in ('ModelInfo.xml', 'Participants.xml', 'Preferences.bpp') if name.casefold() in outer_names) or 'sin coincidencias'}.",
        f"Bytes declarados en ambos niveles: {MAX_EXPANDED_BYTES - budget.remaining_bytes:,}.",
        "Límites: 128 MiB para ZIP y suma expandida, 2 000 entradas, 1 nivel ZIP",
        "anidado, 32 MiB por .diag y 16 MiB por XML. Lectura en memoria sin",
        "extraer archivos, con límites XML de 128 niveles y 250 000 nodos.",
        "",
        *counts("Extensiones externas", Counter(suffix(item.filename) for item in outer)),
        *counts("Entradas dentro de .diag", nested_members),
        *counts("Raíces XML por namespace y nombre (resumen: Diagram.xml)", roots),
        *counts("Namespaces por cantidad de documentos inventariados", namespaces),
        *counts("Categorías de elementos XPDL en Diagram.xml", categories),
    ]
    if inventory:
        report.extend(["Inventario de entradas (nombres locales)", *inventory, ""])
    report.extend([
        "Interpretación y posibles equivalencias",
        "XPDL 2.2 es la versión 2.2 de XML Process Definition Language de la WfMC.",
        "Serializa definiciones de procesos, sus relaciones y datos gráficos.",
        "Para generar BPMN se necesitan reglas explícitas para WorkflowProcess,",
        "Activity, Event, Route y Transition, subprocesos, pools, carriles,",
        "mensajes, asociaciones y objetos de datos. También se requiere asignar",
        "IDs y resolver referencias intra e interdiagrama y convertir posiciones,",
        "dimensiones y rutas de conectores en BPMN DI. Las variantes de eventos,",
        "condiciones, gateways y el enlace de subprocesos requieren pruebas.",
        "",
        "La documentación puede mapearse parcialmente a bpmn:documentation.",
        "Los atributos extendidos, estilos particulares, simulación BPSim,",
        "acciones, preferencias, catálogos y orden de diagramas necesitan",
        "reglas adicionales o pueden perderse durante el intercambio.",
        "Volver a emitir un .bpm exigiría reproducir convenciones del ZIP y",
        "los XML propietarios, resolver relaciones y probar con varias versiones",
        "de Bizagi. Para esta PoC se recomienda BPMN 2.0 con DI como intercambio",
        "y mantener el .bpm como fuente de información específica del producto.",
        "",
        "Referencias",
        "https://wfmc.org/public-documents/",
        "https://www.omg.org/spec/BPMN/2.0.2/",
    ])
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archivo", type=Path)
    parser.add_argument("--summary", action="store_true", help="Omitir nombres internos del archivo.")
    parser.add_argument("--output", type=Path, help="Crear informe en una ruta que aún no exista.")
    args = parser.parse_args()
    try:
        output_report(inspect(args.archivo, args.summary), args.output)
    except (OSError, BadZipFile, ValueError, RuntimeError, NotImplementedError) as error:
        print(f"Inspección interrumpida: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
