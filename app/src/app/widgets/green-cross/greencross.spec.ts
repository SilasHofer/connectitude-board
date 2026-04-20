import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { GreenCross } from './greencross';
import { WidgetStateService } from '../../services/widget-state.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import { CommentTask } from '../../components/comment-board/comment-board';

describe('GreenCross', () => {
  let component: GreenCross;
  let fixture: ComponentFixture<GreenCross>;
  let stateMock: jasmine.SpyObj<WidgetStateService>;
  let liveUpdatesMock: { connectForWidget: jasmine.Spy; disconnect: jasmine.Spy };

  function makeTask(overrides: Partial<CommentTask> = {}): CommentTask {
    return {
      id: 'task-1',
      title: 'Task 1',
      description: '',
      dayKey: '2026-04-10',
      order: 0,
      createdAt: new Date('2026-04-10'),
      ...overrides,
    };
  }

  function makeEntry(value: number | '' = '', comments: CommentTask[] = []) {
    return { value, comments };
  }

  beforeEach(async () => {
    stateMock = jasmine.createSpyObj('WidgetStateService', ['get', 'save']);
    stateMock.get.and.returnValue(of(null));
    stateMock.save.and.returnValue(of(null));

    liveUpdatesMock = {
      connectForWidget: jasmine.createSpy('connectForWidget').and.returnValue(Promise.resolve()),
      disconnect: jasmine.createSpy('disconnect').and.returnValue(Promise.resolve()),
    };

    await TestBed.configureTestingModule({
      imports: [GreenCross],
      providers: [
        { provide: WidgetStateService, useValue: stateMock },
      ],
    })
    .overrideComponent(GreenCross, {
      remove: { providers: [WidgetLiveUpdatesService] },
      add: { providers: [{ provide: WidgetLiveUpdatesService, useValue: liveUpdatesMock }] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(GreenCross);
    component = fixture.componentInstance;
  });

  function init(overrides: { boardId?: string; widgetId?: string } = {}) {
    component.boardId = overrides.boardId ?? 'b-1';
    component.widgetId = overrides.widgetId ?? 'w-1';
    fixture.detectChanges();
  }

  describe('calculateDay()', () => {
    beforeEach(() => init());

    it('returns no-data for undefined', () => {
      expect(component.calculateDay(undefined)).toBe('no-data');
    });

    it('returns no-data for an entry with empty-string value', () => {
      expect(component.calculateDay(makeEntry(''))).toBe('no-data');
    });

    it('returns good for value 1', () => {
      expect(component.calculateDay(makeEntry(1))).toBe('good');
    });

    it('returns ok for value 2', () => {
      expect(component.calculateDay(makeEntry(2))).toBe('ok');
    });

    it('returns bad for value 3', () => {
      expect(component.calculateDay(makeEntry(3))).toBe('bad');
    });

    it('returns no-data for value 0 (below valid range)', () => {
      expect(component.calculateDay(makeEntry(0))).toBe('no-data');
    });

    it('returns no-data for value 4 (above valid range)', () => {
      expect(component.calculateDay(makeEntry(4))).toBe('no-data');
    });

    it('returns no-data for a negative value', () => {
      expect(component.calculateDay(makeEntry(-1))).toBe('no-data');
    });
  });

  describe('formatDateKey()', () => {
    beforeEach(() => {
      init();
      component.currentYear = 2026;
      component.currentMonth = 0; // January
    });

    it('pads single-digit month and day with leading zeros', () => {
      expect(component.formatDateKey(5)).toBe('2026-01-05');
    });

    it('formats double-digit month and day correctly', () => {
      component.currentMonth = 11; // December
      expect(component.formatDateKey(15)).toBe('2026-12-15');
    });
  });

  describe('isToday()', () => {
    beforeEach(() => {
      init();
      component.today = new Date(2026, 3, 14); // April 14 2026
      component.currentYear = 2026;
      component.currentMonth = 3;
    });

    it('returns true when day, month, and year all match', () => {
      expect(component.isToday(14)).toBeTrue();
    });

    it('returns false when day differs', () => {
      expect(component.isToday(15)).toBeFalse();
    });

    it('returns false when navigated to a different month', () => {
      component.currentMonth = 4;
      expect(component.isToday(14)).toBeFalse();
    });

    it('returns false when navigated to a different year', () => {
      component.currentYear = 2025;
      expect(component.isToday(14)).toBeFalse();
    });
  });

  describe('daysInMonth getter', () => {
    beforeEach(() => init());

    it('returns 31 days for January', () => {
      component.currentYear = 2026;
      component.currentMonth = 0;
      expect(component.daysInMonth.length).toBe(31);
    });

    it('returns 30 days for April', () => {
      component.currentYear = 2026;
      component.currentMonth = 3;
      expect(component.daysInMonth.length).toBe(30);
    });

    it('returns 28 days for February in a non-leap year', () => {
      component.currentYear = 2026;
      component.currentMonth = 1;
      expect(component.daysInMonth.length).toBe(28);
    });

    it('returns 29 days for February in a leap year', () => {
      component.currentYear = 2028;
      component.currentMonth = 1;
      expect(component.daysInMonth.length).toBe(29);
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

    it('increments month without year change in mid-year', () => {
      component.currentMonth = 5;
      component.currentYear = 2026;
      component.nextMonth();
      expect(component.currentMonth).toBe(6);
      expect(component.currentYear).toBe(2026);
    });

    it('clears selection and hides popup when changing month', () => {
      component.currentYear = 2026;
      component.currentMonth = 5;
      component.selected.add('2026-06-01');
      component.popupVisible = true;
      component.nextMonth();
      expect(component.selected.size).toBe(0);
      expect(component.popupVisible).toBeFalse();
    });
  });

  describe('displayedDate getter', () => {
    beforeEach(() => init());

    it('formats month name and year for January', () => {
      component.currentYear = 2026;
      component.currentMonth = 0;
      expect(component.displayedDate).toBe('Jan 2026');
    });

    it('formats month name and year for December', () => {
      component.currentYear = 2025;
      component.currentMonth = 11;
      expect(component.displayedDate).toBe('Dec 2025');
    });
  });

  describe('applyStatus()', () => {
    const fakeEvent = { clientX: 0, clientY: 0 } as MouseEvent;

    beforeEach(() => {
      init();
      component.currentYear = 2026;
      component.currentMonth = 3; // April
    });

    it('sets value to 1 for "good"', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('good');
      expect(component.productionData['2026-04-14']?.value).toBe(1);
    });

    it('sets value to 2 for "ok"', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('ok');
      expect(component.productionData['2026-04-14']?.value).toBe(2);
    });

    it('sets value to 3 for "bad"', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('bad');
      expect(component.productionData['2026-04-14']?.value).toBe(3);
    });

    it('preserves existing comments when overwriting a value', () => {
      const comment = makeTask({ dayKey: '2026-04-14' });
      component.productionData['2026-04-14'] = { value: 1, comments: [comment] };
      component.onDayClick(14, fakeEvent);
      component.applyStatus('good');
      expect(component.productionData['2026-04-14']?.comments).toContain(comment);
    });

    it('creates a new entry with empty comments for a previously unknown day', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('ok');
      expect(component.productionData['2026-04-14']?.comments).toEqual([]);
    });

    it('clears selection and hides popup after applying', () => {
      component.onDayClick(14, fakeEvent);
      component.applyStatus('good');
      expect(component.selected.size).toBe(0);
      expect(component.popupVisible).toBeFalse();
    });

    it('persists via saveToApi when boardId and widgetId are set', () => {
      stateMock.save.calls.reset();
      component.onDayClick(14, fakeEvent);
      component.applyStatus('good');
      expect(stateMock.save).toHaveBeenCalledWith('green-cross', 'b-1', 'w-1', jasmine.any(Object));
    });
  });

  describe('onCommentBoardChange()', () => {
    beforeEach(() => init());

    it('returns early when updatedBoard is null', () => {
      component.onCommentBoardChange(null as any);
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('returns early when columns array is empty', () => {
      component.onCommentBoardChange({ columns: [] });
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('distributes tasks to productionData by dayKey', () => {
      component.productionData['2026-04-10'] = makeEntry(1);
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '2026-04-10' })] }] });
      expect(component.productionData['2026-04-10']?.comments.length).toBe(1);
    });

    it('fully replaces comments on each update (does not append to previous list)', () => {
      const old = makeTask({ id: 'old', dayKey: '2026-04-10' });
      component.productionData['2026-04-10'] = makeEntry(1, [old]);
      const newer = makeTask({ id: 'new', dayKey: '2026-04-10' });
      component.onCommentBoardChange({ columns: [{ tasks: [newer] }] });
      const comments = component.productionData['2026-04-10']?.comments;
      expect(comments?.length).toBe(1);
      expect(comments?.[0].id).toBe('new');
    });

    it('preserves the numeric value when adding a comment to an existing entry', () => {
      component.productionData['2026-04-10'] = makeEntry(2);
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '2026-04-10' })] }] });
      expect(component.productionData['2026-04-10']?.value).toBe(2);
    });

    it('creates entry with empty value for a day that had no data', () => {
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '2026-04-20' })] }] });
      expect(component.productionData['2026-04-20']?.value).toBe('');
    });

    it('does not create a corrupt productionData entry for a task with an empty dayKey', () => {
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '' })] }] });
      expect(component.productionData['']).toBeUndefined();
    });

    it('persists the updated state via saveToApi', () => {
      stateMock.save.calls.reset();
      component.onCommentBoardChange({ columns: [{ tasks: [makeTask({ dayKey: '2026-04-10' })] }] });
      expect(stateMock.save).toHaveBeenCalledWith('green-cross', 'b-1', 'w-1', jasmine.any(Object));
    });
  });

  describe('loadFromApi() (via ngOnInit)', () => {
    it('skips the API call when boardId and widgetId are missing', () => {
      init({ boardId: '', widgetId: '' });
      expect(stateMock.get).not.toHaveBeenCalled();
    });

    it('merges saved object-format data into productionData', () => {
      stateMock.get.and.returnValue(of({ '2026-04-10': { value: 2, comments: [] } }));
      init();
      expect(component.productionData['2026-04-10']?.value).toBe(2);
    });

    it('normalizes legacy scalar-format entries (plain number, no comments wrapper)', () => {
      stateMock.get.and.returnValue(of({ '2026-04-10': 1 }));
      init();
      expect(component.productionData['2026-04-10']?.value).toBe(1);
      expect(component.productionData['2026-04-10']?.comments).toEqual([]);
    });

    it('normalizes null value to empty string', () => {
      stateMock.get.and.returnValue(of({ '2026-04-10': null }));
      init();
      expect(component.productionData['2026-04-10']?.value).toBe('');
    });

    it('normalizes NaN to empty string', () => {
      stateMock.get.and.returnValue(of({ '2026-04-10': NaN }));
      init();
      expect(component.productionData['2026-04-10']?.value).toBe('');
    });

    it('leaves productionData empty when saved is null', () => {
      stateMock.get.and.returnValue(of(null));
      init();
      expect(component.productionData).toEqual({});
    });

    it('preserves existing productionData keys when merging saved state', () => {
      stateMock.get.and.returnValue(of({ '2026-04-11': { value: 3, comments: [] } }));
      component.productionData['2026-04-10'] = makeEntry(1);
      component.boardId = 'b-1';
      component.widgetId = 'w-1';
      fixture.detectChanges(); // triggers ngOnInit
      expect(component.productionData['2026-04-10']?.value).toBe(1);
      expect(component.productionData['2026-04-11']?.value).toBe(3);
    });
  });

  describe('connectRealtime() (via ngOnInit)', () => {
    it('skips connecting when boardId and widgetId are missing', () => {
      init({ boardId: '', widgetId: '' });
      expect(liveUpdatesMock.connectForWidget).not.toHaveBeenCalled();
    });

    it('calls connectForWidget with the correct widgetType and IDs', () => {
      init();
      expect(liveUpdatesMock.connectForWidget).toHaveBeenCalledWith(
        jasmine.objectContaining({ widgetType: 'green-cross', boardId: 'b-1', widgetId: 'w-1' })
      );
    });

    it('merges an incoming real-time payload into productionData', () => {
      init();
      const { onUpdate } = liveUpdatesMock.connectForWidget.calls.mostRecent().args[0];
      onUpdate({ '2026-04-20': { value: 3, comments: [] } });
      expect(component.productionData['2026-04-20']?.value).toBe(3);
    });

    it('does not crash when onUpdate receives a null payload', () => {
      init();
      const { onUpdate } = liveUpdatesMock.connectForWidget.calls.mostRecent().args[0];
      expect(() => onUpdate(null)).not.toThrow();
    });
  });

  describe('appendAiCommentIfNeeded() (private)', () => {
    beforeEach(() => {
      init();
      component.today = new Date(2026, 3, 14); // April 14 2026
      component.currentYear = 2026;
      component.currentMonth = 3;
    });

    it('does nothing when aiComment is empty', () => {
      component.aiComment = '';
      (component as any).appendAiCommentIfNeeded();
      expect(component.commentBoard.columns[0].tasks.length).toBe(0);
    });

    it('does nothing when aiComment is only whitespace', () => {
      component.aiComment = '   ';
      (component as any).appendAiCommentIfNeeded();
      expect(component.commentBoard.columns[0].tasks.length).toBe(0);
    });

    it('adds a comment for today when the text is new', () => {
      component.aiComment = 'Machine down';
      (component as any).appendAiCommentIfNeeded();
      expect(component.commentBoard.columns[0].tasks.length).toBe(1);
      expect(component.commentBoard.columns[0].tasks[0].title).toBe('Machine down');
    });

    it('does not add a duplicate when called twice with the same text', () => {
      component.aiComment = 'Machine down';
      (component as any).appendAiCommentIfNeeded();
      (component as any).appendAiCommentIfNeeded();
      expect(component.commentBoard.columns[0].tasks.length).toBe(1);
    });

    it('deduplicates case-insensitively', () => {
      component.aiComment = 'Machine Down';
      (component as any).appendAiCommentIfNeeded();
      component.aiComment = 'machine down';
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
