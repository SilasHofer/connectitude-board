import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';

import { AddNavigationPoint } from './add-navigation-point';

describe('AddNavigationPoint', () => {
  let component: AddNavigationPoint;
  let fixture: ComponentFixture<AddNavigationPoint>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddNavigationPoint],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ type: 'layout' }) },
            paramMap: of(convertToParamMap({ type: 'layout' })),
          },
        },
      ],
    })
      .compileComponents();

    fixture = TestBed.createComponent(AddNavigationPoint);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
