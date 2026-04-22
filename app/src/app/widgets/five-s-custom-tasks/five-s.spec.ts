import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FiveSCustomTasks } from './five-s';
import { ApiService } from '../../services/api.service';

describe('FiveSCustomTasks', () => {
  let component: FiveSCustomTasks;
  let fixture: ComponentFixture<FiveSCustomTasks>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FiveSCustomTasks],
      providers: [
        { provide: ApiService, useValue: { updateLayout: () => ({ subscribe() {} }), createLayout: () => ({ subscribe() {} }) } }
      ]
    })
      .compileComponents();

    fixture = TestBed.createComponent(FiveSCustomTasks);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
