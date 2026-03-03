import { TestBed } from '@angular/core/testing';

import { FiveSService } from './service';

describe('Service', () => {
  let service: FiveSService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FiveSService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
