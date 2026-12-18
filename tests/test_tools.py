from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.compare_bpmn import compare
from tools.safe_xml import parse_xml


FIXTURE = Path(__file__).parent / "fixtures" / "minimo.bpmn"


class XmlToolsTest(unittest.TestCase):
    def compare_with(self, content, expected=()):
        with TemporaryDirectory() as directory:
            candidate = Path(directory) / "candidate.bpmn"
            candidate.write_text(content, encoding="utf-8")
            return compare(FIXTURE, candidate, expected)

    def test_prefixes_and_expected_name(self):
        content = FIXTURE.read_text(encoding="utf-8").replace("xmlns:bpmn=", "xmlns:m=")
        content = content.replace("bpmn:", "m:").replace("Tarea de prueba", "Tarea revisada")
        _, differences = self.compare_with(content, [("Task_Fixture", "Tarea revisada")])
        self.assertEqual(differences, 0)

    def test_reports_reference_waypoint_and_extension_changes(self):
        content = FIXTURE.read_text(encoding="utf-8").replace('targetRef="Task_Fixture"', 'targetRef="Otro"')
        content = content.replace('<di:waypoint x="200"', '<di:waypoint x="210"')
        content = content.replace("Sintético", "Cambiado")
        report, differences = self.compare_with(content)
        self.assertEqual(differences, 3)
        joined = "\n".join(report)
        self.assertIn("@targetRef", joined)
        self.assertIn("waypoint[2] @x", joined)
        self.assertIn("{urn:automationhub:fixture}marker", joined)

    def test_parser_rejects_dtd_in_utf8_and_utf16(self):
        xml = '<!DOCTYPE package [<!ENTITY local "valor">]><package>&local;</package>'
        for encoding in ("utf-8", "utf-16"):
            with self.subTest(encoding=encoding), self.assertRaisesRegex(ValueError, "DTD"):
                parse_xml(xml.encode(encoding))


if __name__ == "__main__":
    unittest.main()
