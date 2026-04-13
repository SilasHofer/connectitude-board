import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WarningPopup } from './warning-popup';

describe('WarningPopup', () => {
  let component: WarningPopup;
  let fixture: ComponentFixture<WarningPopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarningPopup]
    })
      .compileComponents();

    fixture = TestBed.createComponent(WarningPopup);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not render when visible is false', () => {
    component.visible = false;
    fixture.detectChanges();

    const backdrop = fixture.nativeElement.querySelector('.warning-popup-backdrop');
    expect(backdrop).toBeNull();
  });

  it('should emit canceled when backdrop or cancel button is clicked', () => {
    component.visible = true;
    fixture.detectChanges();

    spyOn(component.cancelled, 'emit');

    const backdrop = fixture.nativeElement.querySelector('.warning-popup-backdrop') as HTMLElement;
    backdrop.click();
    expect(component.cancelled.emit).toHaveBeenCalledTimes(1);

    const cancelButton = fixture.nativeElement.querySelector('.btn-cancel') as HTMLElement;
    cancelButton.click();
    expect(component.cancelled.emit).toHaveBeenCalledTimes(2);
  });

  it('should emit confirmed when confirm button is clicked', () => {
    component.visible = true;
    fixture.detectChanges();
    spyOn(component.confirmed, 'emit');

    const confirmButton = fixture.nativeElement.querySelector('.btn-confirm') as HTMLElement;
    confirmButton.click();
    expect(component.confirmed.emit).toHaveBeenCalled();
  });
});
