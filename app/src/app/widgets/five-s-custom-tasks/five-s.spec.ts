import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FiveSCustomTasks } from './five-s';

describe('FiveSCustomTasks', () => {
  let component: FiveSCustomTasks;
  let fixture: ComponentFixture<FiveSCustomTasks>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FiveSCustomTasks]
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
