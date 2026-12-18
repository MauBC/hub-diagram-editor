"""Bounded XML reader shared by the local inspection and comparison tools."""

from xml.etree import ElementTree as ET


MAX_XML_BYTES = 16 * 1024 * 1024
MAX_XML_DEPTH = 128
MAX_XML_ELEMENTS = 250_000


class SafeTree(ET.TreeBuilder):
    def __init__(self, track_namespaces=False):
        super().__init__()
        self.depth = 0
        self.elements = 0
        self.track_namespaces = track_namespaces
        self.pending = {}
        self.namespaces = {}
        self.scopes = []

    def doctype(self, name, public_id, system_id):
        raise ValueError("El XML contiene una declaración DTD, que no está permitida.")

    def start_ns(self, prefix, uri):
        if self.track_namespaces:
            self.pending[prefix or ""] = uri

    def end_ns(self, prefix):
        pass

    def start(self, tag, attrs):
        self.depth += 1
        self.elements += 1
        if self.depth > MAX_XML_DEPTH or self.elements > MAX_XML_ELEMENTS:
            raise ValueError("El XML excede la profundidad o cantidad de nodos permitida.")
        element = super().start(tag, attrs)
        if self.track_namespaces:
            previous = self.scopes[-1] if self.scopes else {}
            current = previous | self.pending if self.pending else previous
            self.pending.clear()
            self.scopes.append(current)
            self.namespaces[element] = current
        return element

    def end(self, tag):
        self.depth -= 1
        if self.track_namespaces:
            self.scopes.pop()
        return super().end(tag)


def parse_xml(data, track_namespaces=False):
    if len(data) > MAX_XML_BYTES:
        raise ValueError("El XML excede el límite de 16 MiB.")
    target = SafeTree(track_namespaces)
    root = ET.fromstring(data, parser=ET.XMLParser(target=target))
    return root, target.namespaces


def read_xml(path, track_namespaces=False):
    with path.open("rb") as stream:
        return parse_xml(stream.read(MAX_XML_BYTES + 1), track_namespaces)


def output_report(lines, path):
    content = "\n".join(lines) + "\n"
    if path:
        # Exclusive creation prevents accidentally replacing a source or existing report.
        with path.open("x", encoding="utf-8") as stream:
            stream.write(content)
        print(f"Informe: {path}")
    else:
        print(content, end="")
