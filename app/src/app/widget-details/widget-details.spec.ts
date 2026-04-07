import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WidgetDetails } from './widget-details';

describe('WidgetDetails', () => {
  let component: WidgetDetails;
  let fixture: ComponentFixture<WidgetDetails>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WidgetDetails]
    })
      .compileComponents();

    fixture = TestBed.createComponent(WidgetDetails);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
