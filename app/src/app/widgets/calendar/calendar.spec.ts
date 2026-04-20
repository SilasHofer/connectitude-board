import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { CalendarComponent } from './calendar';
import { QualityService } from '../../services/quality.service';
import { CostService } from '../../services/cost.service';
import { DeliveryService } from '../../services/delivery.service';
import { WidgetStateService } from '../../services/widget-state.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import { CommentTask } from '../../components/comment-board/comment-board';

describe('CalendarComponent', () => {
  let component: CalendarComponent;
  let fixture: ComponentFixture<CalendarComponent>;
  let qualityMock: jasmine.SpyObj<QualityService>;
  let costMock: jasmine.SpyObj<CostService>;
  let deliveryMock: jasmine.SpyObj<DeliveryService>;
  let stateMock: jasmine.SpyObj<WidgetStateService>;
  let liveUpdatesMock: { connectForWidget: jasmine.Spy; disconnect: jasmine.Spy };

  beforeEach(async () => {
    qualityMock = jasmine.createSpyObj('QualityService', ['getMonthData']);
    qualityMock.getMonthData.and.returnValue(of({}));

    costMock = jasmine.createSpyObj('CostService', ['getMonthData']);
    costMock.getMonthData.and.returnValue(of({}));

    deliveryMock = jasmine.createSpyObj('DeliveryService', ['getMonthData']);
    deliveryMock.getMonthData.and.returnValue(of({}));

    stateMock = jasmine.createSpyObj('WidgetStateService', ['get', 'save']);
    stateMock.get.and.returnValue(of(null));
    stateMock.save.and.returnValue(of(null));

    liveUpdatesMock = {
      connectForWidget: jasmine.createSpy('connectForWidget').and.returnValue(Promise.resolve()),
      disconnect: jasmine.createSpy('disconnect').and.returnValue(Promise.resolve()),
    };

    await TestBed.configureTestingModule({
      imports: [CalendarComponent],
      providers: [
        { provide: QualityService, useValue: qualityMock },
        { provide: CostService, useValue: costMock },
        { provide: DeliveryService, useValue: deliveryMock },
        { provide: WidgetStateService, useValue: stateMock },
      ],
    })
    // WidgetLiveUpdatesService is component-scoped (in @Component providers:[]),
    // so it must be overridden at the component level, not in the root injector.
    .overrideComponent(CalendarComponent, {
      remove: { providers: [WidgetLiveUpdatesService] },
      add: { providers: [{ provide: WidgetLiveUpdatesService, useValue: liveUpdatesMock }] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(CalendarComponent);
    component = fixture.componentInstance;
  });

  function init(overrides: {
    widgetId?: string; boardId?: string; nodeId?: number; type?: string;
    thresholdBad?: number; thresholdGood?: number; useApi?: boolean;
    colorOverrideEnabled?: boolean; colorGood?: string; colorOk?: string; colorBad?: string;
  } = {}) {
    component.widgetId = overrides.widgetId ?? 'w-1';
    component.boardId = overrides.boardId ?? 'b-1';
    component.nodeId = overrides.nodeId ?? 42;
    component.type = overrides.type ?? 'Quality';
    if (overrides.thresholdBad !== undefined) component.thresholdBad = overrides.thresholdBad;
    if (overrides.thresholdGood !== undefined) component.thresholdGood = overrides.thresholdGood;
    if (overrides.useApi !== undefined) component.useApi = overrides.useApi;
    if (overrides.colorOverrideEnabled !== undefined) component.colorOverrideEnabled = overrides.colorOverrideEnabled;
    if (overrides.colorGood !== undefined) component.colorGood = overrides.colorGood;
    if (overrides.colorOk !== undefined) component.colorOk = overrides.colorOk;
    if (overrides.colorBad !== undefined) component.colorBad = overrides.colorBad;
    fixture.detectChanges();
  }

  function makeTask(overrides: Partial<CommentTask> = {}): CommentTask {
    return {
      id: 't-1', title: 'note', description: '',
      dayKey: '2026-04-10', order: 0, createdAt: new Date('2026-04-10'),
      ...overrides,
    };
  }

  describe('calculateDay()', () => {
    beforeEach(() => init());

    it('returns no-data for empty string', () => {
      expect(component.calculateDay('')).toBe('no-data');
    });

    it('returns no-data for undefined', () => {
      expect(component.calculateDay(undefined)).toBe('no-data');
    });

    it('treats thresholdBad as inclusive bad boundary', () => {
      expect(component.calculateDay(80)).toBe('bad');
    });

    it('treats thresholdGood as inclusive good boundary', () => {
      expect(component.calculateDay(100)).toBe('good');
    });

    it('respects custom thresholds', () => {
      component.thresholdBad = 50;
      component.thresholdGood = 70;
      expect(component.calculateDay(50)).toBe('bad');
      expect(component.calculateDay(60)).toBe('ok');
      expect(component.calculateDay(70)).toBe('good');
    });

    it('returns ok for a value strictly between bad and good boundaries', () => {
      expect(component.calculateDay(81)).toBe('ok'); // just above bad
      expect(component.calculateDay(99)).toBe('ok'); // just below good
    });

    it('when thresholds are inverted, bad check wins because it runs first', () => {
      component.thresholdBad = 100;
      component.thresholdGood = 80;
      expect(component.calculateDay(90)).toBe('bad');
    });
  });

  describe('daysInMonth getter', () => {
    beforeEach(() => init());

    it('returns 28 days for February in a non-leap year', () => {
      component.currentYear = 2025;
      component.currentMonth = 1;
      expect(component.daysInMonth.length).toBe(28);
    });

    it('returns 29 days for February in a leap year', () => {
      component.currentYear = 2024;
      component.currentMonth = 1;
      expect(component.daysInMonth.length).toBe(29);
    });
  });

  describe('firstDayOfWeek getter', () => {
    beforeEach(() => init());

    it('maps Sunday (JS day 0) to offset 6, not 0', () => {
      // Jan 1, 2023 was a Sunday
      component.currentYear = 2023;
      component.currentMonth = 0;
      expect(component.firstDayOfWeek).toBe(6);
    });
  });

  describe('isToday()', () => {
    beforeEach(() => {
      init();
      component.today = new Date(2026, 3, 14);
      component.currentYear = 2026;
      component.currentMonth = 3;
    });

    it('returns true when day, month, and year all match', () => {
      expect(component.isToday(14)).toBeTrue();
    });

    it('returns false when navigated to a different month', () => {
      component.currentMonth = 4;
      expect(component.isToday(14)).toBeFalse();
    });

    it('returns false when navigated to a different year', () => {
      component.currentYear = 2020;
      expect(component.isToday(14)).toBeFalse();
    });
  });

  describe('nextMonth() / prevMonth()', () => {
    beforeEach(() => init());

    it('wraps December to January and increments year', () => {
      component.currentMonth = 11;
      component.currentYear = 2026;
      component.nextMonth();
      expect(component.currentMonth).toBe(0);
      expect(component.currentYear).toBe(2027);
    });

    it('wraps January to December and decrements year', () => {
      component.currentMonth = 0;
      component.currentYear = 2026;
      component.prevMonth();
      expect(component.currentMonth).toBe(11);
      expect(component.currentYear).toBe(2025);
    });

    it('triggers a data fetch for the new month', () => {
      component.currentMonth = 5;
      component.currentYear = 2026;
      qualityMock.getMonthData.calls.reset();
      component.nextMonth();
      expect(qualityMock.getMonthData).toHaveBeenCalledWith(2026, 7, component.nodeId, component.useApi);
    });

    it('does not re-fetch a month already in loadedMonths', () => {
      component.currentMonth = 5;
      component.currentYear = 2026;
      component.loadedMonths.add('2026-7');
      qualityMock.getMonthData.calls.reset();
      component.nextMonth();
      expect(qualityMock.getMonthData).not.toHaveBeenCalled();
    });
  });

  describe('getDateKey() (private)', () => {
    beforeEach(() => init());

    it('pads single-digit month and day with leading zeros', () => {
      component.currentYear = 2025;
      component.currentMonth = 2; // March → key "03"
      expect((component as any).getDateKey(5)).toBe('2025-03-05');
    });
  });

  describe('onDayClick()', () => {
    const fakeEvent = { clientX: 100, clientY: 200 } as MouseEvent;

    beforeEach(() => {
      init();
      component.currentYear = 2026;
      component.currentMonth = 3;
    });

    it('does nothing when useApi is true', () => {
      component.useApi = true;
      component.onDayClick(14, fakeEvent);
      expect(component.selected.size).toBe(0);
      expect(component.popupVisible).toBeFalse();
    });

    it('adds the day to selection and shows popup on first click', () => {
      component.onDayClick(14, fakeEvent);
      expect(component.selected.has('2026-04-14')).toBeTrue();
      expect(component.popupVisible).toBeTrue();
    });

    it('deselects the day and hides popup when it was the only selection', () => {
      component.onDayClick(14, fakeEvent);
      component.onDayClick(14, fakeEvent);
      expect(component.selected.size).toBe(0);
      expect(component.popupVisible).toBeFalse();
    });
  });

  describe('applyStatus()', () => {
    const fakeEvent = { clientX: 0, clientY: 0 } as MouseEvent;

    beforeEach(() => {
      init();
      component.currentYear = 2026;
      component.currentMonth = 3;
    });

    it('sets value to thresholdGood for "good"', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('good');
      expect(component.productionData['2026-04-14']?.value).toBe(100);
    });

    it('sets value to midpoint for "ok"', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('ok');
      expect(component.productionData['2026-04-14']?.value).toBe(90); // (100+80)/2
    });

    it('preserves existing comments when overwriting value', () => {
      const comment = makeTask({ dayKey: '2026-04-14' });
      component.productionData['2026-04-14'] = { value: 50, comments: [comment] };
      component.onDayClick(14, fakeEvent);
      component.applyStatus('good');
      expect(component.productionData['2026-04-14']?.comments).toContain(comment);
    });

    it('sets value to thresholdBad for "bad"', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('bad');
      expect(component.productionData['2026-04-14']?.value).toBe(80);
    });

    it('persists via saveToApi', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('good');
      expect(stateMock.save).toHaveBeenCalledWith('calendar', 'b-1', 'w-1', jasmine.any(Object));
    });
  });

  describe('loadMonth()', () => {
    beforeEach(() => init());

    it('skips the fetch for a month already in loadedMonths', () => {
      component.loadedMonths.add('2026-7');
      qualityMock.getMonthData.calls.reset();
      component.loadMonth(2026, 7);
      expect(qualityMock.getMonthData).not.toHaveBeenCalled();
    });

    it('does not overwrite a manually-set (non-empty) value with API data', () => {
      component.productionData['2026-07-01'] = { value: 42, comments: [] };
      qualityMock.getMonthData.and.returnValue(of({ '2026-07-01': 99 }));
      component.loadMonth(2026, 7);
      expect(component.productionData['2026-07-01']?.value).toBe(42);
    });

    it('fills an empty-string placeholder with the API value', () => {
      component.productionData['2026-07-01'] = { value: '', comments: [] };
      qualityMock.getMonthData.and.returnValue(of({ '2026-07-01': 95 }));
      component.loadMonth(2026, 7);
      expect(component.productionData['2026-07-01']?.value).toBe(95);
    });

    it('stores 0 when the API returns a non-finite value (NaN)', () => {
      qualityMock.getMonthData.and.returnValue(of({ '2026-07-01': NaN }));
      component.loadMonth(2026, 7);
      expect(component.productionData['2026-07-01']?.value).toBe(0);
    });

    it('resets isLoading to false on API error', () => {
      qualityMock.getMonthData.and.returnValue(throwError(() => new Error('timeout')));
      component.loadMonth(2026, 7);
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('onCommentBoardChange()', () => {
    beforeEach(() => init());

    it('skips tasks that have no dayKey', () => {
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '' })] }] });
      expect(component.productionData['']).toBeUndefined();
    });

    it('preserves the numeric value when adding a comment', () => {
      component.productionData['2026-04-10'] = { value: 95, comments: [] };
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '2026-04-10' })] }] });
      expect(component.productionData['2026-04-10']?.value).toBe(95);
    });

    it('fully replaces comments — does not append to previous tasks', () => {
      component.productionData['2026-04-10'] = { value: 90, comments: [makeTask({ id: 'old' })] };
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ id: 'new', dayKey: '2026-04-10' })] }] });
      expect(component.productionData['2026-04-10']?.comments.length).toBe(1);
      expect(component.productionData['2026-04-10']?.comments[0].id).toBe('new');
    });

    it('persists the updated state via saveToApi', () => {
      stateMock.save.calls.reset();
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '2026-04-10' })] }] });
      expect(stateMock.save).toHaveBeenCalledWith('calendar', 'b-1', 'w-1', jasmine.any(Object));
    });
  });

  describe('loadFromApi()', () => {
    it('skips the API call when boardId is missing', () => {
      init({ boardId: '' });
      expect(stateMock.get).not.toHaveBeenCalled();
    });

    it('merges the saved state into productionData', () => {
      stateMock.get.and.returnValue(of({ '2026-03-15': { value: 72, comments: [] } }));
      init();
      expect(component.productionData['2026-03-15']?.value).toBe(72);
    });

    it('silently swallows errors', () => {
      stateMock.get.and.returnValue(throwError(() => new Error('404')));
      expect(() => init()).not.toThrow();
    });
  });

  describe('connectRealtime() and live update handling', () => {
    it('skips connecting when boardId is missing', () => {
      init({ boardId: '' });
      expect(liveUpdatesMock.connectForWidget).not.toHaveBeenCalled();
    });

    it('merges an incoming payload into productionData', () => {
      init();
      const { onUpdate } = liveUpdatesMock.connectForWidget.calls.mostRecent().args[0];
      onUpdate({ '2026-04-20': { value: 88, comments: [] } });
      expect(component.productionData['2026-04-20']?.value).toBe(88);
    });

    it('does not crash on a null payload', () => {
      init();
      const { onUpdate } = liveUpdatesMock.connectForWidget.calls.mostRecent().args[0];
      expect(() => onUpdate(null)).not.toThrow();
    });
  });

  describe('getTextColor()', () => {
    beforeEach(() => init());

    it('returns dark text for a light background', () => {
      expect(component.getTextColor('#ffffff')).toBe('#000000');
    });

    it('returns light text for a dark background', () => {
      expect(component.getTextColor('#000000')).toBe('#ffffff');
    });
  });

  describe('effectiveColor getters', () => {
    it('uses hardcoded default when override is disabled', () => {
      init({ colorOverrideEnabled: false, colorGood: '#aaaaaa' });
      expect(component.effectiveColorGood).toBe('#82C341');
    });

    it('uses the provided color when override is enabled', () => {
      init({ colorOverrideEnabled: true, colorGood: '#aaaaaa' });
      expect(component.effectiveColorGood).toBe('#aaaaaa');
    });

    it('effectiveColorOk uses hardcoded default #FFEE00 when override is disabled', () => {
      init({ colorOverrideEnabled: false, colorOk: '#bbbbbb' });
      expect(component.effectiveColorOk).toBe('#FFEE00');
    });

    it('effectiveColorOk uses provided color when override is enabled', () => {
      init({ colorOverrideEnabled: true, colorOk: '#bbbbbb' });
      expect(component.effectiveColorOk).toBe('#bbbbbb');
    });

    it('effectiveColorBad uses hardcoded default #EF5350 when override is disabled', () => {
      init({ colorOverrideEnabled: false, colorBad: '#cccccc' });
      expect(component.effectiveColorBad).toBe('#EF5350');
    });

    it('effectiveColorBad uses provided color when override is enabled', () => {
      init({ colorOverrideEnabled: true, colorBad: '#cccccc' });
      expect(component.effectiveColorBad).toBe('#cccccc');
    });
  });

  describe('resolveFetchData() service routing', () => {
    it('routes type=Quality to qualityService', () => {
      init({ type: 'Quality' });
      expect(qualityMock.getMonthData).toHaveBeenCalled();
      expect(costMock.getMonthData).not.toHaveBeenCalled();
    });

    it('routes type=People to costService (documents current behavior, may be unintended)', () => {
      init({ type: 'People' });
      expect(costMock.getMonthData).toHaveBeenCalled();
    });

    it('falls through to qualityService for an unknown type', () => {
      init({ type: 'Unknown' });
      expect(qualityMock.getMonthData).toHaveBeenCalled();
    });
  });

  describe('appendAiCommentIfNeeded() (private)', () => {
    beforeEach(() => {
      init();
      component.today = new Date(2026, 3, 14);
      component.currentYear = 2026;
      component.currentMonth = 3;
    });

    it('does nothing when aiComment is empty or whitespace', () => {
      component.aiComment = '   ';
      (component as any).appendAiCommentIfNeeded();
      expect(component.commentBoard.columns[0].tasks.length).toBe(0);
    });

    it('does not add a duplicate when called twice with the same text', () => {
      component.aiComment = 'Machine breakdown';
      (component as any).appendAiCommentIfNeeded();
      (component as any).appendAiCommentIfNeeded();
      expect(component.commentBoard.columns[0].tasks.length).toBe(1);
    });

    it('deduplicates case-insensitively', () => {
      component.aiComment = 'Machine Breakdown';
      (component as any).appendAiCommentIfNeeded();
      component.aiComment = 'machine breakdown';
      (component as any).appendAiCommentIfNeeded();
      expect(component.commentBoard.columns[0].tasks.length).toBe(1);
    });
  });

  describe('ngOnDestroy()', () => {
    it('disconnects from the live updates service', () => {
      init();
      component.ngOnDestroy();
      expect(liveUpdatesMock.disconnect).toHaveBeenCalled();
    });
  });
});
