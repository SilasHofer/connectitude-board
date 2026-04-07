import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddNavigationPoint } from './add-navigation-point';

describe('AddNavigationPoint', () => {
  let component: AddNavigationPoint;
  let fixture: ComponentFixture<AddNavigationPoint>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddNavigationPoint]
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
