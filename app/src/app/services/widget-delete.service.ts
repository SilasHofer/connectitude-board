import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class WidgetDeleteService {
  private deleteSubject = new Subject<void>();
  delete$ = this.deleteSubject.asObservable();

  requestDelete() {
    this.deleteSubject.next();
  }
}
