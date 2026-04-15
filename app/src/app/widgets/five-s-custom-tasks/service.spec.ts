import { TestBed } from '@angular/core/testing';

import { FiveSService } from './service';
import { ApiService } from '../../services/api.service';

describe('Service', () => {
  let service: FiveSService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: { updateLayout: () => ({ subscribe() {} }), createLayout: () => ({ subscribe() {} }) } }
      ]
    });
    service = TestBed.inject(FiveSService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
