import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LayoutActionsService {

  private saveSubject = new Subject<void>();
  private loadSubject = new Subject<void>();
  private lockSource = new Subject<void>();


  save$ = this.saveSubject.asObservable();
  load$ = this.loadSubject.asObservable();

  private lockSubject = new Subject<void>();
  lock$ = this.lockSubject.asObservable();
  isLocked = false;

  triggerSave() {
    this.saveSubject.next();
  }

  triggerLoad() {
    this.loadSubject.next();
  }

   triggerLock() {
    this.isLocked = !this.isLocked;
    this.lockSubject.next();
  }

}
