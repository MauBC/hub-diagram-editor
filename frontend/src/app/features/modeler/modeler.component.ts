import {
  AfterViewInit, Component, ElementRef, Injector, OnDestroy, afterNextRender, computed, inject, signal, viewChild
} from '@angular/core';
import type Modeler from 'bpmn-js/lib/Modeler';
import type Canvas from 'diagram-js/lib/core/Canvas';
import type CommandStack from 'diagram-js/lib/command/CommandStack';
import type Modeling from 'bpmn-js/lib/features/modeling/Modeling';
import {
  LucideCircleCheck, LucideCircleHelp, LucideDownload, LucideFilePlus,
  LucideFileText, LucideHand, LucideImage, LucideLassoSelect, LucideListChecks,
  LucideMaximize, LucideMinus, LucideMousePointer2, LucidePlus, LucideRedo2,
  LucideSlidersHorizontal, LucideTrash2, LucideTriangleAlert, LucideUndo2,
  LucideUpload, LucideWandSparkles, LucideWorkflow, LucideX, LucideEye, LucidePencil, LucideZap
} from '@lucide/angular';
import { EXAMPLE_XML, NEW_XML } from './models/starter-diagrams';
import { PALETTE } from './models/palette';
import { ZERO_STATS, type DiagramElement, type PaletteEntry } from './models/modeler.types';
import { ModelerSession } from './services/modeler-session';
import { ChangeState, type HistoryChange } from './services/change-state';
import { downloadDocument, readBpmn, serializeBpmn } from './services/diagram-file';
import { inspectDiagram } from './services/diagram-inspection';
import { checkReferences, parseBpmn } from './services/xml-validation';
import { markReviewed, readActivity } from './rules/mark-reviewed';
import { AutomationAssociationComponent } from './automations/automation-association.component';
import { AutomationDetailsComponent } from './automations/automation-details.component';
import {
  automationReference, canAssociate, refreshAutomationOverlays, setAutomationReference, type AssociatedFigure
} from './automations/automation-associations';

type Panel = 'properties' | 'tools' | 'validation';
type EditorMode = 'edit' | 'view';
type Notice = { kind: 'success' | 'error'; title: string; detail?: string };

@Component({
  selector: 'app-root',
  imports: [
    LucideCircleCheck, LucideCircleHelp, LucideDownload, LucideFilePlus,
    LucideFileText, LucideHand, LucideImage, LucideLassoSelect, LucideListChecks,
    LucideMaximize, LucideMinus, LucideMousePointer2, LucidePlus, LucideRedo2,
    LucideSlidersHorizontal, LucideTrash2, LucideTriangleAlert, LucideUndo2,
    LucideUpload, LucideWandSparkles, LucideWorkflow, LucideX, LucideEye, LucidePencil, LucideZap,
    AutomationAssociationComponent, AutomationDetailsComponent
  ],
  templateUrl: './modeler.component.html',
  styleUrl: './modeler.component.css',
  host: {
    '(window:beforeunload)': 'guardClose($event)',
    '(window:keydown.escape)': 'cancelConnection()'
  }
})
export class ModelerComponent implements AfterViewInit, OnDestroy {
  private readonly canvas = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private readonly properties = viewChild.required<ElementRef<HTMLElement>>('properties');
  private readonly details = viewChild.required(AutomationDetailsComponent);
  private readonly injector = inject(Injector);
  private session?: ModelerSession;
  private readonly changeState = new ChangeState();
  private source?: DiagramElement;
  private dragDepth = 0;

  readonly palette = PALETTE;
  readonly dirty = this.changeState.dirty;
  readonly fileName = signal('Solicitud interna.bpmn');
  readonly title = computed(() => this.fileName().replace(/\.bpmn$/i, ''));
  readonly busy = signal(true);
  readonly ready = signal(false);
  readonly mode = signal<EditorMode>('edit');
  readonly viewOnly = computed(() => this.mode() === 'view');
  readonly associatedFigures = signal<AssociatedFigure[]>([]);
  readonly associationTargets = signal<{ id: string; automationId?: string }[]>([]);
  readonly draggingFile = signal(false);
  readonly notice = signal<Notice | undefined>(undefined);
  readonly selection = signal<DiagramElement[]>([]);
  readonly activity = signal<ReturnType<typeof readActivity>>(undefined);
  readonly connectMode = signal<PaletteEntry | undefined>(undefined);
  readonly hasSource = signal(false);
  readonly zoom = signal(100);
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);
  readonly stats = signal(ZERO_STATS);
  readonly warnings = signal<string[]>([]);
  readonly validation = signal<string[] | null>(null);
  readonly panel = signal<Panel>('properties');
  readonly showHelp = signal(false);
  readonly metrics = computed(() => {
    const stats = this.stats();
    return [
      { label: 'Actividades', value: stats.activities }, { label: 'Eventos', value: stats.events },
      { label: 'Compuertas', value: stats.gateways }, { label: 'Participantes', value: stats.participants },
      { label: 'Carriles', value: stats.lanes }, { label: 'Conexiones', value: stats.connections }
    ];
  });

  ngAfterViewInit(): void {
    this.session = new ModelerSession(this.canvas().nativeElement, this.properties().nativeElement);
    void this.open(EXAMPLE_XML, this.fileName());
  }

  ngOnDestroy(): void {
    this.session?.destroy();
  }

  async newDiagram(): Promise<void> {
    if (!this.viewOnly() && !this.busy() && this.confirmDiscard()) {
      await this.open(NEW_XML, 'Proceso nuevo.bpmn', 'Diagrama creado');
    }
  }

  async pick(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.importFile(file);
  }

  dragEnter(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    if (this.viewOnly()) return;
    this.dragDepth++;
    this.draggingFile.set(true);
  }

  dragOver(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = this.busy() || this.viewOnly() ? 'none' : 'copy';
  }

  dragLeave(): void {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) this.draggingFile.set(false);
  }

  async drop(event: DragEvent): Promise<void> {
    event.preventDefault();
    this.dragDepth = 0;
    this.draggingFile.set(false);
    const files = event.dataTransfer?.files;
    if (!files?.length || this.busy() || this.viewOnly()) return;
    if (files.length > 1) {
      this.notice.set({ kind: 'error', title: 'Suelta un archivo a la vez.' });
      return;
    }
    await this.importFile(files[0]);
  }

  private async importFile(file: File): Promise<void> {
    if (this.busy() || this.viewOnly()) return;
    this.busy.set(true);
    try {
      const xml = await readBpmn(file);
      if (this.confirmDiscard()) await this.open(xml, file.name, 'BPMN importado');
    } catch (error) {
      this.reportError(`No se pudo abrir ${file.name}`, error);
    } finally {
      this.busy.set(false);
    }
  }

  private async open(xml: string, fileName: string, status?: string): Promise<void> {
    const session = this.session;
    if (!session) return;
    this.busy.set(true);
    try {
      const warnings = await session.load(xml);
      this.cancelConnection();
      this.fileName.set(fileName);
      this.warnings.set(warnings);
      this.validation.set(null);
      this.selection.set([]);
      this.activity.set(undefined);
      this.associationTargets.set([]);
      this.changeState.reset();
      this.bind(session.modeler!);
      this.ready.set(true);
      this.panel.set(warnings.length ? 'validation' : 'properties');
      if (status) {
        this.notice.set({
          kind: 'success', title: status, detail: `${fileName} · ${warnings.length} advertencias`
        });
      }
    } catch (error) {
      this.reportError(`No se pudo abrir ${fileName}`, error);
    } finally {
      this.busy.set(false);
    }
  }

  private bind(modeler: Modeler): void {
    const commandStack = modeler.get<CommandStack>('commandStack');
    const synchronize = () => {
      this.stats.set(inspectDiagram(modeler));
      this.canUndo.set(commandStack.canUndo());
      this.canRedo.set(commandStack.canRedo());
      this.updateSelected();
      refreshAutomationOverlays(modeler);
    };
    const updateZoom = () => this.zoom.set(Math.round(modeler.get<Canvas>('canvas').zoom() * 100));
    modeler.on<{ trigger: HistoryChange }>('commandStack.changed', ({ trigger }) => {
      synchronize();
      this.validation.set(null);
      this.changeState.record(trigger);
    });
    modeler.on<{ newSelection: DiagramElement[] }>('selection.changed', ({ newSelection }) => {
      this.selection.set(newSelection);
      this.updateSelected();
    });
    modeler.on('canvas.viewbox.changed', updateZoom);
    modeler.on<{ element: DiagramElement }>('element.click', 2000, ({ element }) => {
      const mode = this.connectMode();
      if (!mode) return;
      const target = element.labelTarget ?? element;
      if (!target.parent) {
        this.cancelConnection();
        return false;
      }
      if (!this.source) {
        this.source = target;
        this.hasSource.set(true);
      } else {
        if (!this.session?.connect(mode.type, this.source, target)) {
          this.notice.set({ kind: 'error', title: 'Conexión no permitida', detail: 'Elige elementos compatibles con el tipo de flujo.' });
        } else {
          this.cancelConnection();
        }
      }
      return false;
    });
    synchronize();
    updateZoom();
  }

  async switchMode(mode: EditorMode): Promise<void> {
    const session = this.session;
    if (!session || !this.ready() || this.busy() || mode === this.mode()) return;
    this.busy.set(true);
    this.notice.set(undefined);
    try {
      if (mode === 'view') {
        const modeler = session.modeler;
        if (!modeler) return;
        this.cancelConnection();
        session.completeEditing();
        const { viewer, figures } = await session.showView(await serializeBpmn(modeler));
        this.associatedFigures.set(figures);
        viewer.on('canvas.viewbox.changed', () => this.updateActiveZoom());
        viewer.on<{ element: DiagramElement }>('element.click', 500, ({ element }) => {
          const id = automationReference(element.labelTarget ?? element);
          if (id) this.showAutomation(id);
        });
      } else {
        session.showEditor();
      }
      this.mode.set(mode);
      afterNextRender(() => {
        const canvas = session.activeDiagram?.get<Canvas>('canvas');
        canvas?.resized();
        this.fit();
        this.updateActiveZoom();
      }, { injector: this.injector });
    } catch (error) {
      this.reportError('No se pudo cambiar el modo del editor', error);
    } finally {
      this.busy.set(false);
    }
  }

  showAutomation(id: string, trigger?: HTMLButtonElement): void {
    if (!this.viewOnly() || this.busy()) return;
    this.details().show(id, () => {
      if (trigger?.isConnected) trigger.focus();
      else this.session?.activeDiagram?.get<Canvas>('canvas').focus();
    });
  }

  changeAssociation(id?: string): void {
    const modeler = this.session?.modeler;
    const element = this.singleSelection();
    if (!modeler || !element || this.busy()) return;
    setAutomationReference(modeler.get<Modeling>('modeling'), element, id);
  }

  private updateSelected(): void {
    const element = this.singleSelection();
    this.activity.set(readActivity(element));
    this.associationTargets.set(canAssociate(element)
      ? [{ id: element.id, automationId: automationReference(element) }] : []);
  }

  private updateActiveZoom(): void {
    const canvas = this.session?.activeDiagram?.get<Canvas>('canvas');
    if (canvas) this.zoom.set(Math.round(canvas.zoom() * 100));
  }

  usePalette(entry: PaletteEntry, event: MouseEvent): void {
    if (this.busy() || this.viewOnly()) return;
    this.tool('select');
    if (entry.action === 'connect') {
      this.connectMode.set(entry);
    } else if (entry.action === 'lane') {
      if (!this.session?.addLane(this.singleSelection())) {
        this.notice.set({ kind: 'error', title: 'Selecciona un participante con proceso o un carril.' });
      }
    } else {
      this.session?.create(entry, event);
    }
  }

  cancelConnection(): void {
    this.connectMode.set(undefined);
    this.hasSource.set(false);
    this.source = undefined;
  }

  tool(tool: 'select' | 'hand' | 'lasso'): void {
    this.cancelConnection();
    this.session?.editTool(tool);
  }

  fit(): void {
    this.session?.fit();
  }

  changeZoom(factor: number): void {
    this.session?.zoom(factor);
  }

  history(action: 'undo' | 'redo'): void {
    this.session?.history(action);
  }

  remove(): void {
    this.session?.removeSelection();
  }

  reviewActivity(): void {
    const element = this.singleSelection();
    const modeler = this.session?.modeler;
    if (!element || !modeler) return;
    if (markReviewed(modeler.get<Modeling>('modeling'), element)) {
      this.notice.set({ kind: 'success', title: 'Actividad revisada', detail: 'El cambio se puede deshacer desde la barra de herramientas.' });
    }
  }

  async validate(): Promise<void> {
    const modeler = this.session?.modeler;
    if (!modeler || this.busy()) return;
    this.panel.set('validation');
    this.busy.set(true);
    try {
      const xml = await serializeBpmn(modeler);
      this.validation.set(checkReferences(parseBpmn(xml)));
    } catch (error) {
      this.reportError('No se pudo comprobar el diagrama', error);
    } finally {
      this.busy.set(false);
    }
  }

  async export(format: 'bpmn' | 'svg'): Promise<void> {
    const modeler = this.session?.modeler;
    if (!modeler || this.busy()) return;
    this.busy.set(true);
    const name = `${this.title()}.${format}`;
    try {
      if (format === 'bpmn') {
        const position = this.changeState.position;
        const xml = await serializeBpmn(modeler);
        downloadDocument(xml, name, 'application/xml;charset=utf-8');
        this.changeState.markSaved(position);
      } else {
        const { svg } = await modeler.saveSVG();
        if (!svg) throw new Error('No se pudo generar la imagen.');
        downloadDocument(svg, name, 'image/svg+xml;charset=utf-8');
      }
      this.notice.set({ kind: 'success', title: `${format.toUpperCase()} exportado`, detail: name });
    } catch (error) {
      this.reportError('No se pudo exportar el diagrama', error);
    } finally {
      this.busy.set(false);
    }
  }

  guardClose(event: BeforeUnloadEvent): void {
    if (!this.dirty()) return;
    event.preventDefault();
    event.returnValue = '';
  }

  private confirmDiscard(): boolean {
    return !this.dirty() || window.confirm('Hay cambios sin exportar. ¿Quieres descartarlos?');
  }

  private singleSelection(): DiagramElement | undefined {
    const elements = this.selection();
    return elements.length === 1 ? elements[0].labelTarget ?? elements[0] : undefined;
  }

  private reportError(title: string, error: unknown): void {
    this.notice.set({
      kind: 'error', title, detail: error instanceof Error ? error.message : 'Error inesperado del modelador.'
    });
  }
}
