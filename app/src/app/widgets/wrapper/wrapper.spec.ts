import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { By } from '@angular/platform-browser';
import { BehaviorSubject } from 'rxjs';

import { WrapperComponent } from './wrapper';
import { WidgetSettingsModalService } from '../../services/widget-settings-modal';

@Component({ selector: 'app-settings-modal', template: '', standalone: true })
class StubSettingsModal {
  @Input() open = false;
  @Input() widgetType = '';
  @Input() currentInputs: Record<string, any> = {};
  @Output() settingsChanged = new EventEmitter<Record<string, any>>();
  @Output() fontSizeChange = new EventEmitter<number>();
  @Output() closed = new EventEmitter<void>();
}

describe('WrapperComponent', () => {
  let component: WrapperComponent;
  let fixture: ComponentFixture<WrapperComponent>;
  let openWidgetIdSubject: BehaviorSubject<string | null>;
  let modalMock: { open: jasmine.Spy; close: jasmine.Spy; openWidgetId$: any };

  beforeEach(async () => {
    openWidgetIdSubject = new BehaviorSubject<string | null>(null);
    modalMock = {
      open: jasmine.createSpy('open'),
      close: jasmine.createSpy('close'),
      openWidgetId$: openWidgetIdSubject.asObservable(),
    };

    await TestBed.configureTestingModule({
      imports: [WrapperComponent],
      providers: [{ provide: WidgetSettingsModalService, useValue: modalMock }],
    })
    .overrideComponent(WrapperComponent, {
      set: { imports: [CommonModule, StubSettingsModal] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(WrapperComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('default inputs', () => {
    it('editMode defaults to false', () => {
      expect(component.editMode).toBeFalse();
    });

    it('widgetType defaults to empty string', () => {
      expect(component.widgetType).toBe('');
    });

    it('widgetId defaults to empty string', () => {
      expect(component.widgetId).toBe('');
    });

    it('fontSize defaults to 14', () => {
      expect(component.fontSize).toBe(14);
    });
  });

  describe('openConfig()', () => {
    it('does not call modal.open when editMode is false', () => {
      component.editMode = false;
      component.widgetId = 'my-widget';
      component.openConfig();
      expect(modalMock.open).not.toHaveBeenCalled();
    });

    it('does not call modal.open when editMode is true but widgetId is empty', () => {
      component.editMode = true;
      component.widgetId = '';
      component.openConfig();
      expect(modalMock.open).not.toHaveBeenCalled();
    });

    it('calls modal.open(widgetId) when editMode is true and widgetId is set', () => {
      component.editMode = true;
      component.widgetId = 'my-widget';
      component.openConfig();
      expect(modalMock.open).toHaveBeenCalledWith('my-widget');
    });

    it('stops event propagation when an event is provided', () => {
      component.editMode = true;
      component.widgetId = 'my-widget';
      const event = new MouseEvent('click');
      spyOn(event, 'stopPropagation');
      component.openConfig(event);
      expect(event.stopPropagation).toHaveBeenCalled();
    });
  });

  describe('closeConfig()', () => {
    it('calls modal.close()', () => {
      component.closeConfig();
      expect(modalMock.close).toHaveBeenCalled();
    });
  });

  describe('onSettingsChanged(inputs)', () => {
    it('emits settingsChanged with the provided object', () => {
      const emitted: Record<string, any>[] = [];
      component.settingsChanged.subscribe(v => emitted.push(v));
      component.onSettingsChanged({ fontSize: 16, color: 'red' });
      expect(emitted).toEqual([{ fontSize: 16, color: 'red' }]);
    });
  });

  describe('onFontSizeChange(size)', () => {
    it('updates component.fontSize', () => {
      component.onFontSizeChange(20);
      expect(component.fontSize).toBe(20);
    });

    it('emits fontSizeChange with the new size', () => {
      const emitted: number[] = [];
      component.fontSizeChange.subscribe(v => emitted.push(v));
      component.onFontSizeChange(24);
      expect(emitted).toEqual([24]);
    });
  });

  describe('template: settings button visibility', () => {
    it('does not render settings button when editMode is false', () => {
      component.editMode = false;
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.settings-btn')).toBeNull();
    });

    it('renders settings button when editMode is true', () => {
      component.editMode = true;
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.settings-btn')).toBeTruthy();
    });
  });

  describe('template: app-settings-modal [open] binding', () => {
    let modal: StubSettingsModal;

    beforeEach(() => {
      modal = fixture.debugElement.query(By.directive(StubSettingsModal)).componentInstance;
    });

    it('is false when openWidgetId$ emits null', () => {
      component.widgetId = 'w1';
      fixture.detectChanges();
      openWidgetIdSubject.next(null);
      fixture.detectChanges();
      expect(modal.open).toBeFalse();
    });

    it('is false when openWidgetId$ emits a different widget id', () => {
      component.widgetId = 'w1';
      fixture.detectChanges();
      openWidgetIdSubject.next('w2');
      fixture.detectChanges();
      expect(modal.open).toBeFalse();
    });

    it("is true when openWidgetId$ emits this widget's id", () => {
      component.widgetId = 'w1';
      fixture.detectChanges();
      openWidgetIdSubject.next('w1');
      fixture.detectChanges();
      expect(modal.open).toBeTrue();
    });
  });

  describe('template: app-settings-modal output wiring', () => {
    let stub: StubSettingsModal;

    beforeEach(() => {
      stub = fixture.debugElement.query(By.directive(StubSettingsModal)).componentInstance;
    });

    it('(settingsChanged) from stub emits settingsChanged output', () => {
      const emitted: Record<string, any>[] = [];
      component.settingsChanged.subscribe(v => emitted.push(v));
      stub.settingsChanged.emit({ key: 'value' });
      expect(emitted).toEqual([{ key: 'value' }]);
    });

    it('(fontSizeChange) from stub updates fontSize', () => {
      stub.fontSizeChange.emit(18);
      expect(component.fontSize).toBe(18);
    });

    it('(fontSizeChange) from stub emits fontSizeChange output', () => {
      const emitted: number[] = [];
      component.fontSizeChange.subscribe(v => emitted.push(v));
      stub.fontSizeChange.emit(18);
      expect(emitted).toEqual([18]);
    });

    it('(closed) from stub calls modal.close()', () => {
      stub.closed.emit();
      expect(modalMock.close).toHaveBeenCalled();
    });
  });
});
