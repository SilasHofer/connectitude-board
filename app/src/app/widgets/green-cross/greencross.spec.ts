import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GreenCross } from './greencross';

describe('GreenCross', () => {
  let component: GreenCross;
  let fixture: ComponentFixture<GreenCross>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GreenCross]
    })
      .compileComponents();

    fixture = TestBed.createComponent(GreenCross);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
