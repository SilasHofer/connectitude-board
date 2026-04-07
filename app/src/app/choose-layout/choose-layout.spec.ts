import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChooseLayout } from './choose-layout';

describe('ChooseLayout', () => {
  let component: ChooseLayout;
  let fixture: ComponentFixture<ChooseLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChooseLayout]
    })
      .compileComponents();

    fixture = TestBed.createComponent(ChooseLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
