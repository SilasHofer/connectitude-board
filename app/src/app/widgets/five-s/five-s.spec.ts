import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FiveS } from './five-s';

describe('FiveS', () => {
  let component: FiveS;
  let fixture: ComponentFixture<FiveS>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FiveS]
    })
      .compileComponents();

    fixture = TestBed.createComponent(FiveS);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
