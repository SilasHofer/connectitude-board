import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LayoutActionsService {

  private saveSubject = new Subject<void>();
  private loadSubject = new Subject<void>();
  private lockSource = new Subject<void>();

  private collapsedState = new BehaviorSubject<boolean>(true);
  isCollapsed$ = this.collapsedState.asObservable();

  save$ = this.saveSubject.asObservable();
  load$ = this.loadSubject.asObservable();

  private lockSubject = new Subject<void>();
  lock$ = this.lockSubject.asObservable();
  isLocked = false;

  private newLayoutSubject = new Subject<void>();
  newLayout$ = this.newLayoutSubject.asObservable();

  triggerSave() {
    this.saveSubject.next();
  }

  triggerLoad() {
    this.loadSubject.next();
  }

  triggerNewLayout() {
    const keys = [
      'calenderData',
      'dashboard-layouts',
      'last-layout-id',
    ];
    keys.forEach(key => localStorage.removeItem(key));
    this.newLayoutSubject.next();
  }

  triggerLock() {
    this.isLocked = !this.isLocked;
    this.lockSubject.next();
  }

  setCollapsed(value: boolean) {
    this.collapsedState.next(value);
  }


}
