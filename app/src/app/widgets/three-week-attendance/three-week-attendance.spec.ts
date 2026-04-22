import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { ThreeWeekAttendanceComponent } from './three-week-attendance';
import { WidgetStateService } from '../../services/widget-state.service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';

interface Cell { date: Date; status: string; }
interface Person { name: string; role: string; days: Cell[]; task?: string; }

function makeCell(date: Date, status = 'present'): Cell {
  return { date, status };
}

function makePerson(overrides: Partial<Person> = {}): Person {
  return {
    name: 'Test Person',
    role: 'Dev',
    days: Array.from({ length: 21 }, (_, i) => makeCell(new Date(2024, 0, i + 1))),
    task: '',
    ...overrides,
  };
}

describe('ThreeWeekAttendanceComponent', () => {
  let component: ThreeWeekAttendanceComponent;
  let fixture: ComponentFixture<ThreeWeekAttendanceComponent>;
  let stateMock: jasmine.SpyObj<WidgetStateService>;
  let liveUpdatesMock: jasmine.SpyObj<WidgetLiveUpdatesService>;

  beforeEach(async () => {
    stateMock = jasmine.createSpyObj('WidgetStateService', ['get', 'save']);
    stateMock.get.and.returnValue(of(null));
    stateMock.save.and.returnValue(of({}));

    liveUpdatesMock = jasmine.createSpyObj('WidgetLiveUpdatesService', ['connectForWidget', 'disconnect']);
    liveUpdatesMock.connectForWidget.and.returnValue(Promise.resolve());
    liveUpdatesMock.disconnect.and.returnValue(Promise.resolve());

    await TestBed.configureTestingModule({
      imports: [ThreeWeekAttendanceComponent],
      providers: [{ provide: WidgetStateService, useValue: stateMock }],
    })
    .overrideProvider(WidgetLiveUpdatesService, { useValue: liveUpdatesMock })
    .compileComponents();

    fixture = TestBed.createComponent(ThreeWeekAttendanceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    stateMock.save.calls.reset();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('default inputs', () => {
    it('widgetId defaults to "default-widget"', () => {
      expect(component.widgetId).toBe('default-widget');
    });

    it('boardId defaults to "default"', () => {
      expect(component.boardId).toBe('default');
    });

    it('showTasks defaults to false', () => {
      expect(component.showTasks).toBeFalse();
    });

    it('showRoles defaults to false', () => {
      expect(component.showRoles).toBeFalse();
    });

    it('daysPerWeek defaults to 5', () => {
      expect(component.daysPerWeek).toBe(5);
    });

    it('people is populated with 10 members after init', () => {
      expect(component.people.length).toBe(10);
    });
  });

  describe('getDayLabel(date)', () => {
    it('returns "Mon" for a Monday', () => {
      expect(component.getDayLabel(new Date(2024, 0, 1))).toBe('Mon');
    });

    it('returns "Fri" for a Friday', () => {
      expect(component.getDayLabel(new Date(2024, 0, 5))).toBe('Fri');
    });
  });

  describe('getDateLabel(date)', () => {
    it('returns the day-of-month as a string', () => {
      expect(component.getDateLabel(new Date(2024, 0, 15))).toBe('15');
    });

    it('returns "1" for the first of the month', () => {
      expect(component.getDateLabel(new Date(2024, 0, 1))).toBe('1');
    });
  });

  describe('isWeekDivider(index)', () => {
    it('returns true at index 5 when daysPerWeek is 5', () => {
      component.daysPerWeek = 5;
      expect(component.isWeekDivider(5)).toBeTrue();
    });

    it('returns true at index 10 when daysPerWeek is 5', () => {
      component.daysPerWeek = 5;
      expect(component.isWeekDivider(10)).toBeTrue();
    });

    it('returns false at index 4', () => {
      component.daysPerWeek = 5;
      expect(component.isWeekDivider(4)).toBeFalse();
    });

    it('returns false at index 11', () => {
      component.daysPerWeek = 5;
      expect(component.isWeekDivider(11)).toBeFalse();
    });

    it('returns true at index 7 after setWorkdays(7)', () => {
      component.setWorkdays(7);
      expect(component.isWeekDivider(7)).toBeTrue();
    });

    it('returns true at index 14 after setWorkdays(7)', () => {
      component.setWorkdays(7);
      expect(component.isWeekDivider(14)).toBeTrue();
    });
  });

  describe('getVisibleDays(person)', () => {
    let person: Person;

    beforeEach(() => {
      person = makePerson();
    });

    it('returns 15 cells when daysPerWeek is 5', () => {
      component.daysPerWeek = 5;
      expect(component.getVisibleDays(person as any).length).toBe(15);
    });

    it('returns 21 cells when daysPerWeek is 7', () => {
      component.daysPerWeek = 7;
      expect(component.getVisibleDays(person as any).length).toBe(21);
    });

    it('first cell of week 2 (visible index 5) comes from source index 7, not 5', () => {
      component.daysPerWeek = 5;
      const visible = component.getVisibleDays(person as any);
      expect(visible[5]).toBe(person.days[7] as any);
    });

    it('first cell of week 3 (visible index 10) comes from source index 14', () => {
      component.daysPerWeek = 5;
      const visible = component.getVisibleDays(person as any);
      expect(visible[10]).toBe(person.days[14] as any);
    });
  });

  describe('getTaskList(person)', () => {
    it('returns [] for an empty task string', () => {
      expect(component.getTaskList({ task: '' } as any)).toEqual([]);
    });

    it('returns [] when task is undefined', () => {
      expect(component.getTaskList({} as any)).toEqual([]);
    });

    it('splits comma-separated tasks', () => {
      expect(component.getTaskList({ task: 'Task A, Task B' } as any)).toEqual(['Task A', 'Task B']);
    });

    it('trims whitespace from each task', () => {
      expect(component.getTaskList({ task: '  Task  ' } as any)).toEqual(['Task']);
    });

    it('filters out blank entries after trimming', () => {
      expect(component.getTaskList({ task: 'A,  , B' } as any)).toEqual(['A', 'B']);
    });
  });

  describe('getDayDominantStatus(dayIndex)', () => {
    it('returns "present" when all people are present', () => {
      component.people = [makePerson() as any, makePerson() as any];
      expect(component.getDayDominantStatus(0)).toBe('present');
    });

    it('returns the majority status', () => {
      const p1 = makePerson();
      const p2 = makePerson();
      const p3 = makePerson();
      p1.days[0].status = 'absent';
      p2.days[0].status = 'absent';
      component.people = [p1, p2, p3] as any;
      expect(component.getDayDominantStatus(0)).toBe('absent');
    });

    it('tie-breaks by priority: absent beats late', () => {
      const p1 = makePerson();
      const p2 = makePerson();
      p1.days[0].status = 'absent';
      p2.days[0].status = 'late';
      component.people = [p1, p2] as any;
      expect(component.getDayDominantStatus(0)).toBe('absent');
    });

    it('excludes weekend cells from the count', () => {
      const p1 = makePerson();
      const p2 = makePerson();
      p1.days[0].status = 'weekend';
      p2.days[0].status = 'absent';
      component.people = [p1, p2] as any;
      expect(component.getDayDominantStatus(0)).toBe('absent');
    });

    it('returns "present" when all visible cells are weekends', () => {
      const p1 = makePerson();
      p1.days[0].status = 'weekend';
      component.people = [p1] as any;
      expect(component.getDayDominantStatus(0)).toBe('present');
    });
  });

  describe('onCellClick / isSelected / cancelSelection', () => {
    let cell: Cell;

    beforeEach(() => {
      cell = makeCell(new Date(2024, 0, 1), 'present');
    });

    it('isSelected returns false before any click', () => {
      expect(component.isSelected(cell as any)).toBeFalse();
    });

    it('clicking a non-weekend cell adds it to selected', () => {
      component.onCellClick(cell as any, { clientX: 10, clientY: 20 } as MouseEvent);
      expect(component.isSelected(cell as any)).toBeTrue();
    });

    it('clicking a non-weekend cell shows the popup', () => {
      component.onCellClick(cell as any, { clientX: 10, clientY: 20 } as MouseEvent);
      expect(component.popupVisible).toBeTrue();
    });

    it('records popupPosition from the click coordinates', () => {
      component.onCellClick(cell as any, { clientX: 50, clientY: 100 } as MouseEvent);
      expect(component.popupPosition).toEqual({ x: 50, y: 100 });
    });

    it('clicking the same cell again removes it from selected', () => {
      const event = { clientX: 0, clientY: 0 } as MouseEvent;
      component.onCellClick(cell as any, event);
      component.onCellClick(cell as any, event);
      expect(component.isSelected(cell as any)).toBeFalse();
    });

    it('hides popup when the last selected cell is deselected', () => {
      const event = { clientX: 0, clientY: 0 } as MouseEvent;
      component.onCellClick(cell as any, event);
      component.onCellClick(cell as any, event);
      expect(component.popupVisible).toBeFalse();
    });

    it('clicking a weekend cell is a no-op: nothing is added to selected', () => {
      const weekendCell = makeCell(new Date(2024, 0, 6), 'weekend');
      component.onCellClick(weekendCell as any, { clientX: 0, clientY: 0 } as MouseEvent);
      expect(component.selected.size).toBe(0);
      expect(component.popupVisible).toBeFalse();
    });

    it('cancelSelection clears selected and hides popup', () => {
      component.onCellClick(cell as any, { clientX: 0, clientY: 0 } as MouseEvent);
      component.cancelSelection();
      expect(component.selected.size).toBe(0);
      expect(component.popupVisible).toBeFalse();
    });
  });

  describe('applyStatus(status)', () => {
    it('sets the status on all selected cells', () => {
      const cell1 = makeCell(new Date(2024, 0, 1));
      const cell2 = makeCell(new Date(2024, 0, 2));
      component.selected.add(cell1 as any);
      component.selected.add(cell2 as any);
      component.applyStatus('absent' as any);
      expect(cell1.status).toBe('absent');
      expect(cell2.status).toBe('absent');
    });

    it('clears selection and hides popup after applying', () => {
      const cell = makeCell(new Date(2024, 0, 1));
      component.selected.add(cell as any);
      component.applyStatus('late' as any);
      expect(component.selected.size).toBe(0);
      expect(component.popupVisible).toBeFalse();
    });

    it('calls widgetStateService.save', () => {
      const cell = makeCell(new Date(2024, 0, 1));
      component.selected.add(cell as any);
      component.applyStatus('present' as any);
      expect(stateMock.save).toHaveBeenCalled();
    });
  });

  describe('setWorkdays(days)', () => {
    it('does not call save when the value is unchanged', () => {
      component.daysPerWeek = 5;
      component.setWorkdays(5);
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('updates daysPerWeek when a new value is provided', () => {
      component.setWorkdays(7);
      expect(component.daysPerWeek).toBe(7);
    });

    it('calls save when daysPerWeek changes', () => {
      component.setWorkdays(6);
      expect(stateMock.save).toHaveBeenCalled();
    });
  });

  describe('ngOnDestroy()', () => {
    it('calls liveUpdates.disconnect()', () => {
      component.ngOnDestroy();
      expect(liveUpdatesMock.disconnect).toHaveBeenCalled();
    });
  });
});
