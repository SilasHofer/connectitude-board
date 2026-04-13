import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';

import { WidgetDetails } from './widget-details';

describe('WidgetDetails', () => {
  let component: WidgetDetails;
  let fixture: ComponentFixture<WidgetDetails>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WidgetDetails],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ name: 'produced-units' }) },
          },
        },
      ],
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
