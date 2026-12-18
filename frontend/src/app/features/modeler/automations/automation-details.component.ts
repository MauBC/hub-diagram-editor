import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { LucideBookOpen, LucideBuilding2, LucideX, LucideZap } from '@lucide/angular';
import { AUTOMATION_CATALOG, type Automation } from './automation-catalog';

@Component({
  selector: 'app-automation-details',
  imports: [LucideBookOpen, LucideBuilding2, LucideX, LucideZap],
  templateUrl: './automation-details.component.html',
  styleUrl: './automation-details.component.css'
})
export class AutomationDetailsComponent {
  private readonly catalog = inject(AUTOMATION_CATALOG);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private request = 0;
  private returnFocus?: () => void;
  readonly automationId = signal('');
  readonly item = signal<Automation | undefined>(undefined);
  readonly loading = signal(false);
  readonly failed = signal(false);

  show(id: string, returnFocus: () => void): void {
    const request = ++this.request;
    this.returnFocus = returnFocus;
    this.automationId.set(id);
    this.item.set(undefined);
    this.failed.set(false);
    this.loading.set(true);
    const dialog = this.dialog().nativeElement;
    if (!dialog.open) dialog.showModal();
    void this.catalog.getById(id).then(item => {
      if (request === this.request) this.item.set(item);
    }).catch(() => {
      if (request === this.request) this.failed.set(true);
    }).finally(() => {
      if (request === this.request) this.loading.set(false);
    });
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  closed(): void {
    this.request++;
    this.returnFocus?.();
    this.returnFocus = undefined;
  }
}
