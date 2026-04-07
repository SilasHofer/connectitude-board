import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WidgetMenu } from './widget-menu';

describe('WidgetMenu', () => {
  let component: WidgetMenu;
  let fixture: ComponentFixture<WidgetMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WidgetMenu]
    })
      .compileComponents();

    fixture = TestBed.createComponent(WidgetMenu);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
