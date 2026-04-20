import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { LabelTextInput } from './label-text-input';
import { LayoutActionsService } from '../../services/layout-actions.service';

describe('LabelTextInput', () => {
  let component: LabelTextInput;
  let fixture: ComponentFixture<LabelTextInput>;
  let lockSubject: Subject<void>;
  let actionsMock: { isLocked: boolean; lock$: ReturnType<Subject<void>['asObservable']> };

  beforeEach(async () => {
    lockSubject = new Subject<void>();
    actionsMock = { isLocked: false, lock$: lockSubject.asObservable() };

    await TestBed.configureTestingModule({
      imports: [LabelTextInput],
      providers: [{ provide: LayoutActionsService, useValue: actionsMock }],
    }).compileComponents();
  });

  function createComponent(opts: { isLocked?: boolean; value?: string; fontSize?: number } = {}) {
    actionsMock.isLocked = opts.isLocked ?? false;
    fixture = TestBed.createComponent(LabelTextInput);
    component = fixture.componentInstance;
    if (opts.value !== undefined) component.value = opts.value;
    if (opts.fontSize !== undefined) component.fontSize = opts.fontSize;
    fixture.detectChanges();
  }

  describe('constructor — initial isProduction state', () => {
    it('is false when the layout is unlocked at creation', () => {
      createComponent({ isLocked: false });
      expect(component.isProduction).toBeFalse();
    });

    it('is true when the layout is already locked at creation', () => {
      createComponent({ isLocked: true });
      expect(component.isProduction).toBeTrue();
    });
  });

  describe('lock$ subscription', () => {
    it('sets isProduction to true when lock$ emits and isLocked is true', () => {
      createComponent({ isLocked: false });
      actionsMock.isLocked = true;
      lockSubject.next();
      expect(component.isProduction).toBeTrue();
    });

    it('sets isProduction to false when lock$ emits and isLocked is false', () => {
      createComponent({ isLocked: true });
      actionsMock.isLocked = false;
      lockSubject.next();
      expect(component.isProduction).toBeFalse();
    });

    it('reflects multiple toggles correctly', () => {
      createComponent({ isLocked: false });
      actionsMock.isLocked = true;
      lockSubject.next();
      expect(component.isProduction).toBeTrue();
      actionsMock.isLocked = false;
      lockSubject.next();
      expect(component.isProduction).toBeFalse();
    });
  });

  describe('template — edit mode (isProduction = false)', () => {
    beforeEach(() => createComponent({ isLocked: false }));

    it('renders an input element', () => {
      expect(fixture.nativeElement.querySelector('input')).toBeTruthy();
    });

    it('does not render the readonly div', () => {
      expect(fixture.nativeElement.querySelector('.widget-value')).toBeNull();
    });

    it('component.value defaults to empty string', () => {
      expect(component.value).toBe('');
    });

    it('component.value reflects a custom initial @Input value', () => {
      createComponent({ isLocked: false, value: 'hello' });
      expect(component.value).toBe('hello');
    });

    it('updates component value when user types (view → model)', () => {
      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
      input.value = 'typed text';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(component.value).toBe('typed text');
    });

    it('applies the default fontSize of 14px to the input', () => {
      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
      expect(input.style.fontSize).toBe('14px');
    });

    it('applies a custom fontSize to the input', () => {
      createComponent({ isLocked: false, fontSize: 20 });
      const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
      expect(input.style.fontSize).toBe('20px');
    });
  });

  describe('template — readonly mode (isProduction = true)', () => {
    beforeEach(() => createComponent({ isLocked: true }));

    it('renders the readonly div', () => {
      expect(fixture.nativeElement.querySelector('.widget-value')).toBeTruthy();
    });

    it('does not render an input element', () => {
      expect(fixture.nativeElement.querySelector('input')).toBeNull();
    });

    it('displays the current value as text', () => {
      createComponent({ isLocked: true, value: 'my text' });
      const div = fixture.nativeElement.querySelector('.widget-value') as HTMLElement;
      expect(div.textContent?.trim()).toBe('my text');
    });

    it('applies the default fontSize of 14px to the readonly div', () => {
      const div = fixture.nativeElement.querySelector('.widget-value') as HTMLElement;
      expect(div.style.fontSize).toBe('14px');
    });

    it('applies a custom fontSize to the readonly div', () => {
      createComponent({ isLocked: true, fontSize: 24 });
      const div = fixture.nativeElement.querySelector('.widget-value') as HTMLElement;
      expect(div.style.fontSize).toBe('24px');
    });
  });

  describe('lock$ — template switches on state change', () => {
    it('replaces input with readonly div when locked', () => {
      createComponent({ isLocked: false });
      actionsMock.isLocked = true;
      lockSubject.next();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('input')).toBeNull();
      expect(fixture.nativeElement.querySelector('.widget-value')).toBeTruthy();
    });

    it('replaces readonly div with input when unlocked', () => {
      createComponent({ isLocked: true });
      actionsMock.isLocked = false;
      lockSubject.next();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.widget-value')).toBeNull();
      expect(fixture.nativeElement.querySelector('input')).toBeTruthy();
    });
  });

  describe('ngOnDestroy()', () => {
    it('unsubscribes so further lock$ emissions no longer update isProduction', () => {
      createComponent({ isLocked: false });
      component.ngOnDestroy();
      actionsMock.isLocked = true;
      lockSubject.next();
      expect(component.isProduction).toBeFalse();
    });
  });
});
