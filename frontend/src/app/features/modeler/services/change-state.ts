import { signal } from '@angular/core';

export type HistoryChange = 'execute' | 'undo' | 'redo' | 'clear';

export class ChangeState {
  readonly dirty = signal(false);
  private serial = 0;
  private history = [this.serial];
  private index = 0;
  private saved = this.serial;

  get position(): number {
    return this.history[this.index];
  }

  reset(): void {
    this.clearHistory();
    this.markSaved(this.position);
  }

  markSaved(position: number): void {
    this.saved = position;
    this.dirty.set(this.position !== this.saved);
  }

  record(change: HistoryChange): void {
    switch (change) {
      case 'execute':
        this.index++;
        this.history.splice(this.index, this.history.length - this.index, ++this.serial);
        break;
      case 'undo':
        this.index--;
        break;
      case 'redo':
        this.index++;
        break;
      case 'clear': {
        const wasDirty = this.position !== this.saved;
        this.clearHistory();
        if (!wasDirty) this.saved = this.position;
        break;
      }
    }
    this.dirty.set(this.position !== this.saved);
  }

  private clearHistory(): void {
    this.history = [++this.serial];
    this.index = 0;
  }
}
