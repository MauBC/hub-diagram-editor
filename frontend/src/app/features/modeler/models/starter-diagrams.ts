export const EXAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
 xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
 xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
 xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
 xmlns:bioc="http://bpmn.io/schema/bpmn/biocolor/1.0"
 id="Definitions_Example" targetNamespace="urn:automationhub:bpmn">
  <bpmn:process id="Process_Example" name="Solicitud interna" isExecutable="false">
    <bpmn:startEvent id="Start_Example" name="Solicitud recibida"><bpmn:outgoing>Flow_Start</bpmn:outgoing></bpmn:startEvent>
    <bpmn:userTask id="Task_Review" name="Revisar solicitud"><bpmn:incoming>Flow_Start</bpmn:incoming><bpmn:outgoing>Flow_Review</bpmn:outgoing></bpmn:userTask>
    <bpmn:exclusiveGateway id="Gateway_Decision" name="¿Aprobada?"><bpmn:incoming>Flow_Review</bpmn:incoming><bpmn:outgoing>Flow_Yes</bpmn:outgoing><bpmn:outgoing>Flow_No</bpmn:outgoing></bpmn:exclusiveGateway>
    <bpmn:task id="Task_Approve" name="Registrar aprobación"><bpmn:incoming>Flow_Yes</bpmn:incoming><bpmn:outgoing>Flow_Approved</bpmn:outgoing></bpmn:task>
    <bpmn:task id="Task_Notify" name="Notificar rechazo"><bpmn:incoming>Flow_No</bpmn:incoming><bpmn:outgoing>Flow_Rejected</bpmn:outgoing></bpmn:task>
    <bpmn:endEvent id="End_Example" name="Solicitud cerrada"><bpmn:incoming>Flow_Approved</bpmn:incoming><bpmn:incoming>Flow_Rejected</bpmn:incoming></bpmn:endEvent>
    <bpmn:sequenceFlow id="Flow_Start" sourceRef="Start_Example" targetRef="Task_Review" />
    <bpmn:sequenceFlow id="Flow_Review" sourceRef="Task_Review" targetRef="Gateway_Decision" />
    <bpmn:sequenceFlow id="Flow_Yes" name="Sí" sourceRef="Gateway_Decision" targetRef="Task_Approve" />
    <bpmn:sequenceFlow id="Flow_No" name="No" sourceRef="Gateway_Decision" targetRef="Task_Notify" />
    <bpmn:sequenceFlow id="Flow_Approved" sourceRef="Task_Approve" targetRef="End_Example" />
    <bpmn:sequenceFlow id="Flow_Rejected" sourceRef="Task_Notify" targetRef="End_Example" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diagram_Example">
    <bpmndi:BPMNPlane id="Plane_Example" bpmnElement="Process_Example">
      <bpmndi:BPMNShape id="Start_Example_di" bpmnElement="Start_Example" bioc:fill="#e3f7ee" bioc:stroke="#28816a">
        <dc:Bounds x="35" y="177" width="36" height="36" />
        <bpmndi:BPMNLabel><dc:Bounds x="6" y="223" width="94" height="24" /></bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Task_Review_di" bpmnElement="Task_Review" bioc:fill="#eef5ff" bioc:stroke="#5476a8">
        <dc:Bounds x="119" y="156" width="122" height="78" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Gateway_Decision_di" bpmnElement="Gateway_Decision" bioc:fill="#fff4da" bioc:stroke="#977129" isMarkerVisible="true">
        <dc:Bounds x="291" y="169" width="52" height="52" />
        <bpmndi:BPMNLabel><dc:Bounds x="277" y="228" width="80" height="18" /></bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Task_Approve_di" bpmnElement="Task_Approve" bioc:fill="#edf7f5" bioc:stroke="#468574">
        <dc:Bounds x="406" y="77" width="130" height="74" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="Task_Notify_di" bpmnElement="Task_Notify" bioc:fill="#f3f5fa" bioc:stroke="#61718d">
        <dc:Bounds x="406" y="241" width="130" height="74" />
      </bpmndi:BPMNShape>
      <bpmndi:BPMNShape id="End_Example_di" bpmnElement="End_Example" bioc:fill="#fcece8" bioc:stroke="#a55c58">
        <dc:Bounds x="603" y="177" width="36" height="36" />
        <bpmndi:BPMNLabel><dc:Bounds x="572" y="224" width="98" height="24" /></bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
      <bpmndi:BPMNEdge id="Flow_Start_di" bpmnElement="Flow_Start">
        <di:waypoint x="71" y="195" />
        <di:waypoint x="119" y="195" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_Review_di" bpmnElement="Flow_Review">
        <di:waypoint x="241" y="195" />
        <di:waypoint x="291" y="195" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_Yes_di" bpmnElement="Flow_Yes">
        <di:waypoint x="317" y="169" />
        <di:waypoint x="317" y="114" />
        <di:waypoint x="406" y="114" />
        <bpmndi:BPMNLabel><dc:Bounds x="357" y="94" width="12" height="14" /></bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_No_di" bpmnElement="Flow_No">
        <di:waypoint x="317" y="221" />
        <di:waypoint x="317" y="278" />
        <di:waypoint x="406" y="278" />
        <bpmndi:BPMNLabel><dc:Bounds x="357" y="255" width="16" height="14" /></bpmndi:BPMNLabel>
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_Approved_di" bpmnElement="Flow_Approved">
        <di:waypoint x="536" y="114" />
        <di:waypoint x="621" y="114" />
        <di:waypoint x="621" y="177" />
      </bpmndi:BPMNEdge>
      <bpmndi:BPMNEdge id="Flow_Rejected_di" bpmnElement="Flow_Rejected">
        <di:waypoint x="536" y="278" />
        <di:waypoint x="621" y="278" />
        <di:waypoint x="621" y="213" />
      </bpmndi:BPMNEdge>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

export const NEW_XML = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
 xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
 xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
 id="Definitions_New" targetNamespace="urn:automationhub:bpmn">
  <bpmn:process id="Process_New" isExecutable="false">
    <bpmn:startEvent id="Start_New" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="Diagram_New">
    <bpmndi:BPMNPlane id="Plane_New" bpmnElement="Process_New">
      <bpmndi:BPMNShape id="Start_New_di" bpmnElement="Start_New">
        <dc:Bounds x="180" y="150" width="36" height="36" />
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;
