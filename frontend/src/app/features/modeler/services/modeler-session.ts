import type BaseViewer from 'bpmn-js/lib/BaseViewer';
import Modeler from 'bpmn-js/lib/Modeler';
import NavigatedViewer from 'bpmn-js/lib/NavigatedViewer';
import type Canvas from 'diagram-js/lib/core/Canvas';
import type CommandStack from 'diagram-js/lib/command/CommandStack';
import type Create from 'diagram-js/lib/features/create/Create';
import type Dragging from 'diagram-js/lib/features/dragging/Dragging';
import type HandTool from 'diagram-js/lib/features/hand-tool/HandTool';
import type LassoTool from 'diagram-js/lib/features/lasso-tool/LassoTool';
import type Rules from 'diagram-js/lib/features/rules/Rules';
import type Selection from 'diagram-js/lib/features/selection/Selection';
import type DirectEditing from 'diagram-js-direct-editing/lib/DirectEditing';
import type ElementFactory from 'bpmn-js/lib/features/modeling/ElementFactory';
import type Modeling from 'bpmn-js/lib/features/modeling/Modeling';
import type { Shape } from 'bpmn-js/lib/model/Types';
import { BpmnPropertiesPanelModule, BpmnPropertiesProviderModule } from 'bpmn-js-properties-panel';
import type { DiagramElement, PaletteEntry } from '../models/modeler.types';
import { translate } from '../models/translate';
import {
  automationModdleExtensions, refreshAutomationOverlays, type AssociatedFigure
} from '../automations/automation-associations';

interface PropertiesPanel {
  attachTo(parent: HTMLElement): void;
}

export class ModelerSession {
  private editor?: Modeler;
  private viewer?: NavigatedViewer;
  private viewport?: HTMLElement;
  private viewViewport?: HTMLElement;
  private observer?: ResizeObserver;
  private closed = false;

  constructor(private readonly host: HTMLElement, private readonly properties: HTMLElement) {
    this.observer = new ResizeObserver(() => this.activeDiagram?.get<Canvas>('canvas').resized());
    this.observer.observe(host);
  }

  get modeler(): Modeler | undefined {
    return this.viewer ? undefined : this.editor;
  }

  get activeDiagram(): BaseViewer | undefined {
    return this.viewer ?? this.editor;
  }

  async load(xml: string): Promise<string[]> {
    const viewport = this.createViewport('editor-viewport');
    let candidate: Modeler | undefined;
    try {
      candidate = new Modeler({
        container: viewport,
        moddleExtensions: automationModdleExtensions,
        additionalModules: [
          BpmnPropertiesPanelModule,
          BpmnPropertiesProviderModule,
          { translate: ['value', translate] }
        ]
      });
      const result = await candidate.importXML(xml);
      if (this.closed) throw new Error('El editor se cerró.');
      this.fit(candidate);
      candidate.get<PropertiesPanel>('propertiesPanel').attachTo(this.properties);
      this.editor?.destroy();
      this.viewport?.remove();
      this.editor = candidate;
      this.viewport = viewport;
      viewport.classList.remove('staging');
      const warnings = result.warnings as (string | { message: string })[];
      return warnings.map(warning => typeof warning === 'string' ? warning : warning.message);
    } catch (error) {
      candidate?.destroy();
      viewport.remove();
      throw error;
    }
  }

  completeEditing(): void {
    const editor = this.modeler;
    if (!editor) return;
    const directEditing = editor.get<DirectEditing>('directEditing');
    if (directEditing.isActive()) directEditing.complete();
    this.editTool('select');
  }

  async showView(xml: string): Promise<{ viewer: NavigatedViewer; figures: AssociatedFigure[] }> {
    const viewport = this.createViewport('viewer-viewport');
    let candidate: NavigatedViewer | undefined;
    try {
      candidate = new NavigatedViewer({
        container: viewport,
        moddleExtensions: automationModdleExtensions,
        additionalModules: [{ translate: ['value', translate] }]
      });
      await candidate.importXML(xml);
      if (this.closed) throw new Error('El editor se cerró.');
      this.fit(candidate);
      const figures = refreshAutomationOverlays(candidate);
      this.editor?.detach();
      this.viewport?.remove();
      this.viewer = candidate;
      this.viewViewport = viewport;
      viewport.classList.remove('staging');
      return { viewer: candidate, figures };
    } catch (error) {
      candidate?.destroy();
      viewport.remove();
      throw error;
    }
  }

  showEditor(): void {
    if (!this.viewer || !this.editor || !this.viewport) return;
    this.host.append(this.viewport);
    this.editor.attachTo(this.viewport);
    this.viewer.destroy();
    this.viewViewport?.remove();
    this.viewer = undefined;
    this.viewViewport = undefined;
  }

  private createViewport(kind: string): HTMLElement {
    const viewport = document.createElement('div');
    viewport.className = `diagram-viewport ${kind} staging`;
    this.host.append(viewport);
    return viewport;
  }

  destroy(): void {
    this.closed = true;
    this.observer?.disconnect();
    this.viewer?.destroy();
    this.viewViewport?.remove();
    this.editor?.destroy();
    this.viewport?.remove();
    this.viewer = undefined;
    this.editor = undefined;
  }

  fit(diagram = this.activeDiagram): void {
    if (!diagram) return;
    const canvas = diagram.get<Canvas>('canvas');
    const { inner, outer } = canvas.viewbox();
    if (!outer.width || !outer.height) return;
    const scale = Math.min(
      Math.max(1, outer.width - 88) / Math.max(inner.width, 1),
      Math.max(1, outer.height - 110) / Math.max(inner.height, 1),
      1.15
    );
    const width = outer.width / scale;
    const height = outer.height / scale;
    canvas.viewbox({
      x: inner.x + (inner.width - width) / 2,
      y: inner.y + (inner.height - height) / 2,
      width,
      height
    });
  }

  zoom(factor: number): void {
    const canvas = this.activeDiagram?.get<Canvas>('canvas');
    if (!canvas) return;
    const { outer } = canvas.viewbox();
    const scale = Math.max(Math.min(canvas.zoom() * factor, 4), Math.min(canvas.zoom(), 0.08));
    canvas.zoom(scale, { x: outer.width / 2, y: outer.height / 2 });
  }

  editTool(tool: 'select' | 'hand' | 'lasso'): void {
    if (!this.modeler) return;
    this.modeler.get<Dragging>('dragging').cancel(true);
    if (tool === 'hand') this.modeler.get<HandTool>('handTool').toggle();
    if (tool === 'lasso') this.modeler.get<LassoTool>('lassoTool').toggle();
  }

  create(entry: PaletteEntry, event: MouseEvent): void {
    if (!this.modeler) return;
    const factory = this.modeler.get<ElementFactory>('elementFactory');
    const shape = entry.type === 'bpmn:Participant'
      ? factory.createParticipantShape()
      : factory.createShape({ type: entry.type, isExpanded: entry.type === 'bpmn:SubProcess' ? false : undefined });
    this.modeler.get<Create>('create').start(event, shape);
  }

  addLane(element?: DiagramElement): boolean {
    if (!element || !this.modeler) return false;
    const object = element.businessObject;
    if (!object.$instanceOf('bpmn:Lane') &&
        !(object.$instanceOf('bpmn:Participant') && object.processRef)) return false;
    this.modeler.get<Modeling>('modeling').addLane(element as Shape, 'bottom');
    return true;
  }

  connect(type: string, source: DiagramElement, target: DiagramElement): boolean {
    if (!this.modeler) return false;
    const rule = this.modeler.get<Rules>('rules').allowed('connection.create', { source, target }) as unknown as
      { type: string } | undefined;
    if (rule?.type !== type) return false;
    this.modeler.get<Modeling>('modeling').connect(source, target, rule);
    return true;
  }

  removeSelection(): void {
    if (!this.modeler) return;
    const elements = this.modeler.get<Selection>('selection').get();
    if (!elements.length) return;
    const allowed = this.modeler.get<Rules>('rules').allowed('elements.delete', { elements });
    if (allowed !== false) this.modeler.get<Modeling>('modeling').removeElements(
      Array.isArray(allowed) ? allowed : elements
    );
  }

  history(action: 'undo' | 'redo'): void {
    this.modeler?.get<CommandStack>('commandStack')[action]();
  }
}
