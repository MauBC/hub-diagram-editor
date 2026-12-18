import { Component, effect, inject, input, output, signal } from '@angular/core';
import { LucideZap } from '@lucide/angular';
import { AUTOMATION_CATALOG, type Automation } from './automation-catalog';

@Component({
  selector: 'app-automation-association',
  imports: [LucideZap],
  templateUrl: './automation-association.component.html',
  styleUrl: './automation-association.component.css'
})
export class AutomationAssociationComponent {
  private readonly catalog = inject(AUTOMATION_CATALOG);
  readonly associatedId = input<string>();
  readonly associationChange = output<string | undefined>();
  readonly query = signal('');
  readonly draftId = signal('');
  readonly matches = signal<readonly Automation[]>([]);
  readonly current = signal<Automation | undefined>(undefined);
  readonly loading = signal(true);
  readonly searchError = signal(false);

  constructor() {
    effect(onCleanup => {
      const query = this.query();
      let active = true;
      onCleanup(() => { active = false; });
      this.loading.set(true);
      this.searchError.set(false);
      this.matches.set([]);
      void this.catalog.search(query).then(matches => {
        if (active) this.matches.set(matches);
      }).catch(() => {
        if (active) this.searchError.set(true);
      }).finally(() => {
        if (active) this.loading.set(false);
      });
    });

    effect(onCleanup => {
      const id = this.associatedId();
      let active = true;
      onCleanup(() => { active = false; });
      this.current.set(undefined);
      if (id) void this.catalog.getById(id).then(item => {
        if (active) this.current.set(item);
      }).catch(() => {
        // The persisted reference stays visible as a fallback while the catalog is inaccessible.
      });
    });
  }

  search(query: string): void {
    this.draftId.set('');
    this.query.set(query);
  }

  apply(id: string | undefined): void {
    if (id && (this.loading() || !this.matches().some(item => item.id === id))) return;
    this.associationChange.emit(id);
    this.draftId.set('');
  }
}
