import { TestBed } from '@angular/core/testing';

import { TodoService } from './service';
import { ApiService } from '../../services/api.service';

describe('Service', () => {
  let service: TodoService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        TodoService,
        { provide: ApiService, useValue: { updateLayout: () => ({ subscribe() {} }), createLayout: () => ({ subscribe() {} }) } }
      ]
    });
    service = TestBed.inject(TodoService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
