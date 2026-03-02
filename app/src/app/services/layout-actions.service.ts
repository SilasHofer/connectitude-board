import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class LayoutActionsService {

  private saveSubject = new Subject<void>();
  private loadSubject = new Subject<void>();

  save$ = this.saveSubject.asObservable();
  load$ = this.loadSubject.asObservable();

  triggerSave() {
    this.saveSubject.next();
  }

  triggerLoad() {
    this.loadSubject.next();
  }
}