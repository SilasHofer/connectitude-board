import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LayoutActionsService {

  private saveSubject = new Subject<void>();
  private loadSubject = new Subject<void>();

  save$ = this.saveSubject.asObservable();
  load$ = this.loadSubject.asObservable();

  private lockSubject = new Subject<boolean>();
  lock$ = this.lockSubject.asObservable();

  editMode = false;

  triggerSave() {
    this.saveSubject.next();
  }

  triggerLoad() {
    this.loadSubject.next();
  }

  triggerLock() {
    this.editMode = !this.editMode;
    this.lockSubject.next(this.editMode);
  }
}