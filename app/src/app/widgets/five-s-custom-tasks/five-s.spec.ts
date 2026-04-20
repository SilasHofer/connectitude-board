import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { FiveSCustomTasks } from './five-s';
import { FiveSService } from './service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import { AuditItem, FiveSBoard, FiveSCategory, TaskDefinition } from './five-s';

describe('FiveSCustomTasks', () => {
  let component: FiveSCustomTasks;
  let fixture: ComponentFixture<FiveSCustomTasks>;
  let boardSubject: BehaviorSubject<FiveSBoard | null>;
  let serviceMock: jasmine.SpyObj<FiveSService>;
  let liveUpdatesMock: { connectForWidget: jasmine.Spy; disconnect: jasmine.Spy };

  const defaultTasks: TaskDefinition[] = [
    { id: 'task-a', name: 'Remove clutter', category: 'sort', order: 0 },
    { id: 'task-b', name: 'Label items', category: 'setInOrder', order: 0 },
  ];
  const defaultScores: Record<string, number> = { 'task-a': 4, 'task-b': 3 };

  beforeEach(async () => {
    boardSubject = new BehaviorSubject<FiveSBoard | null>(null);

    serviceMock = jasmine.createSpyObj(
      'FiveSService',
      ['init', 'loadBoard', 'setBoard', 'getBoard$', 'addAuditItem', 'editAuditItem', 'deleteAuditItem'],
    );
    serviceMock.getBoard$.and.returnValue(boardSubject.asObservable());
    serviceMock.loadBoard.and.returnValue(Promise.resolve({ id: 'w-1', name: '5S Audit Board', auditItems: [] }));
    serviceMock.addAuditItem.and.returnValue(Promise.resolve());
    serviceMock.editAuditItem.and.returnValue(Promise.resolve());
    serviceMock.deleteAuditItem.and.returnValue(Promise.resolve());

    liveUpdatesMock = {
      connectForWidget: jasmine.createSpy('connectForWidget').and.returnValue(Promise.resolve()),
      disconnect: jasmine.createSpy('disconnect').and.returnValue(Promise.resolve()),
    };

    await TestBed.configureTestingModule({ imports: [FiveSCustomTasks] })
      .overrideComponent(FiveSCustomTasks, {
        remove: { providers: [FiveSService, WidgetLiveUpdatesService] },
        add: {
          providers: [
            { provide: FiveSService, useValue: serviceMock },
            { provide: WidgetLiveUpdatesService, useValue: liveUpdatesMock },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(FiveSCustomTasks);
    component = fixture.componentInstance;
  });

  function init(overrides: { boardId?: string; widgetId?: string } = {}) {
    fixture.componentRef.setInput('boardId', overrides.boardId ?? 'b-1');
    fixture.componentRef.setInput('widgetId', overrides.widgetId ?? 'w-1');
    fixture.detectChanges();
  }

  function makeItem(overrides: Partial<AuditItem> = {}): AuditItem {
    return {
      id: 'item-1',
      area: 'Storage',
      taskDefinitions: [...defaultTasks],
      scores: { ...defaultScores },
      date: new Date('2026-01-15'),
      ...overrides,
    };
  }

  describe('ngOnInit()', () => {
    it('calls service.init with boardId and widgetId inputs', () => {
      init({ boardId: 'my-board', widgetId: 'my-widget' });
      expect(serviceMock.init).toHaveBeenCalledWith('my-board', 'my-widget');
    });

    it('calls liveUpdates.connectForWidget with widgetType five-s-custom-tasks', () => {
      init();
      expect(liveUpdatesMock.connectForWidget).toHaveBeenCalledWith(
        jasmine.objectContaining({ widgetType: 'five-s-custom-tasks' })
      );
    });

    it('updates component.board when getBoard$() emits', () => {
      init();
      const board: FiveSBoard = { id: 'w-1', name: '5S Audit Board', auditItems: [] };
      boardSubject.next(board);
      expect(component.board?.id).toBe('w-1');
    });

    it('sets loadingState to Error when loadBoard rejects', async () => {
      serviceMock.loadBoard.and.returnValue(Promise.reject(new Error('fail')));
      init();
      await fixture.whenStable();
      expect((component as any).loadingState).toBe('error');
    });
  });

  describe('loadData()', () => {
    it('sets loadingState to Error when service.loadBoard throws', async () => {
      serviceMock.loadBoard.and.returnValue(Promise.reject(new Error('fail')));
      await component.loadData();
      expect((component as any).loadingState).toBe('error');
    });
  });

  describe('calculateTotal()', () => {
    it('sums only scores for task ids present in taskDefinitions', () => {
      const item = makeItem({ scores: { 'task-a': 4, 'task-b': 3, 'orphan': 99 } });
      // orphan is not in taskDefinitions, should be excluded
      expect(component.calculateTotal(item)).toBe(7);
    });

    it('returns 0 when taskDefinitions is empty', () => {
      const item = makeItem({ taskDefinitions: [], scores: { 'task-a': 5 } });
      expect(component.calculateTotal(item)).toBe(0);
    });

    it('returns the full sum when all scores match taskDefinitions', () => {
      const item = makeItem({ scores: { 'task-a': 5, 'task-b': 5 } });
      expect(component.calculateTotal(item)).toBe(10);
    });
  });

  describe('getScoreColor()', () => {
    it('returns score-good for 4 and 5', () => {
      expect(component.getScoreColor(4)).toBe('score-good');
      expect(component.getScoreColor(5)).toBe('score-good');
    });

    it('returns score-medium for exactly 3', () => {
      expect(component.getScoreColor(3)).toBe('score-medium');
    });

    it('returns score-poor for 1 and 2', () => {
      expect(component.getScoreColor(1)).toBe('score-poor');
      expect(component.getScoreColor(2)).toBe('score-poor');
    });
  });

  describe('getTotalColor()', () => {
    it('uses item task count as max (2 tasks → max 10)', () => {
      const item = makeItem(); // 2 tasks → max 10
      expect(component.getTotalColor(8, item)).toBe('total-good');   // 80%
      expect(component.getTotalColor(6, item)).toBe('total-medium'); // 60%
      expect(component.getTotalColor(5, item)).toBe('total-poor');   // 50%
    });

    it('returns total-poor when taskDefinitions is empty (avoids divide-by-zero producing NaN)', () => {
      const item = makeItem({ taskDefinitions: [] });
      expect(component.getTotalColor(0, item)).toBe('total-poor');
    });

    it('boundary: 80% is good, just below is medium', () => {
      const item = makeItem({ // 2 tasks → max 10
        taskDefinitions: defaultTasks,
      });
      expect(component.getTotalColor(8, item)).toBe('total-good');
      expect(component.getTotalColor(7, item)).toBe('total-medium');
    });
  });

  describe('getMaxScore()', () => {
    it('returns item task count * 5 when item is provided', () => {
      const item = makeItem(); // 2 tasks
      expect(component.getMaxScore(item)).toBe(10);
    });

    it('returns newTaskDefinitions count * 5 when no item provided', () => {
      component.newTaskDefinitions = [...defaultTasks]; // 2 tasks
      expect(component.getMaxScore()).toBe(10);
    });

    it('returns 0 when item has no taskDefinitions', () => {
      const item = makeItem({ taskDefinitions: [] });
      expect(component.getMaxScore(item)).toBe(0);
    });
  });

  describe('initializeScoresForNewItem()', () => {
    it('sets a score of 3 for each task in newTaskDefinitions', () => {
      component.newTaskDefinitions = [...defaultTasks];
      component.initializeScoresForNewItem();
      expect(component.newScores['task-a']).toBe(3);
      expect(component.newScores['task-b']).toBe(3);
    });

    it('resets previously existing scores', () => {
      component.newTaskDefinitions = [...defaultTasks];
      component.newScores = { 'old-task': 5 };
      component.initializeScoresForNewItem();
      expect(component.newScores['old-task']).toBeUndefined();
    });
  });

  describe('getTasksByCategory()', () => {
    it('returns tasks matching the category from newTaskDefinitions', () => {
      component.newTaskDefinitions = [...defaultTasks];
      const result = component.getTasksByCategory('sort');
      expect(result.length).toBe(1);
      expect(result[0].id).toBe('task-a');
    });

    it('returns tasks from the provided item when given', () => {
      const item = makeItem();
      const result = component.getTasksByCategory('setInOrder', item);
      expect(result.length).toBe(1);
      expect(result[0].id).toBe('task-b');
    });

    it('returns tasks sorted by order', () => {
      component.newTaskDefinitions = [
        { id: 't2', name: 'B', category: 'sort', order: 2 },
        { id: 't1', name: 'A', category: 'sort', order: 1 },
        { id: 't0', name: 'C', category: 'sort', order: 0 },
      ];
      const result = component.getTasksByCategory('sort');
      expect(result.map(t => t.order)).toEqual([0, 1, 2]);
    });

    it('returns empty array when no tasks match', () => {
      component.newTaskDefinitions = [...defaultTasks];
      expect(component.getTasksByCategory('shine')).toEqual([]);
    });
  });

  describe('getCategoryLabel()', () => {
    it('returns the display label for a known category', () => {
      expect(component.getCategoryLabel('sort')).toBe('Sort (Seiri)');
      expect(component.getCategoryLabel('sustain')).toBe('Sustain (Shitsuke)');
    });

    it('falls back to the raw key for an unknown category', () => {
      expect(component.getCategoryLabel('unknown' as FiveSCategory)).toBe('unknown');
    });
  });

  describe('hasTasksInCategory()', () => {
    it('returns true when the category has tasks in newTaskDefinitions', () => {
      component.newTaskDefinitions = [...defaultTasks];
      expect(component.hasTasksInCategory('sort')).toBeTrue();
    });

    it('returns false when the category has no tasks', () => {
      component.newTaskDefinitions = [...defaultTasks];
      expect(component.hasTasksInCategory('shine')).toBeFalse();
    });
  });

  describe('showAddDialog getter/setter', () => {
    it('is false initially', () => {
      expect(component.showAddDialog).toBeFalse();
    });

    it('setting true makes the getter return true and showEditDialog false', () => {
      component.showAddDialog = true;
      expect(component.showAddDialog).toBeTrue();
      expect(component.showEditDialog).toBeFalse();
    });
  });

  describe('showEditDialog getter/setter', () => {
    it('setting true makes showAddDialog false (mutually exclusive)', () => {
      component.showAddDialog = true;
      component.showEditDialog = true;
      expect(component.showAddDialog).toBeFalse();
      expect(component.showEditDialog).toBeTrue();
    });
  });

  describe('openAddDialog()', () => {
    it('sets showAddDialog to true', () => {
      component.openAddDialog();
      expect(component.showAddDialog).toBeTrue();
    });

    it('resets newArea before opening', () => {
      component.newArea = 'dirty';
      component.openAddDialog();
      expect(component.newArea).toBe('');
    });

    it('resets newTaskDefinitions before opening', () => {
      component.newTaskDefinitions = [...defaultTasks];
      component.openAddDialog();
      expect(component.newTaskDefinitions).toEqual([]);
    });
  });

  describe('addTask()', () => {
    it('appends a new task to newTaskDefinitions', async () => {
      component.newTaskName = 'Inspect cables';
      component.selectedCategory = 'shine';
      await component.addTask();
      expect(component.newTaskDefinitions.length).toBe(1);
      expect(component.newTaskDefinitions[0].name).toBe('Inspect cables');
      expect(component.newTaskDefinitions[0].category).toBe('shine');
    });

    it('clears newTaskName after adding', async () => {
      component.newTaskName = 'Inspect cables';
      await component.addTask();
      expect(component.newTaskName).toBe('');
    });

    it('adds a default score of 3 for the new task', async () => {
      component.newTaskName = 'Inspect cables';
      await component.addTask();
      const id = component.newTaskDefinitions[0].id;
      expect(component.newScores[id]).toBe(3);
    });

    it('sets order equal to current task count in that category', async () => {
      component.newTaskDefinitions = [
        { id: 't1', name: 'First', category: 'sort', order: 0 },
      ];
      component.newTaskName = 'Second';
      component.selectedCategory = 'sort';
      await component.addTask();
      const added = component.newTaskDefinitions.find(t => t.name === 'Second')!;
      expect(added.order).toBe(1);
    });

    it('does nothing when newTaskName is blank', async () => {
      component.newTaskName = '   ';
      await component.addTask();
      expect(component.newTaskDefinitions.length).toBe(0);
    });

    it('task id is prefixed with task-', async () => {
      component.newTaskName = 'Check';
      await component.addTask();
      expect(component.newTaskDefinitions[0].id).toMatch(/^task-/);
    });
  });

  describe('deleteTask()', () => {
    it('removes the matching task from newTaskDefinitions', async () => {
      component.newTaskDefinitions = [...defaultTasks];
      component.newScores = { ...defaultScores };
      await component.deleteTask('task-a');
      expect(component.newTaskDefinitions.length).toBe(1);
      expect(component.newTaskDefinitions[0].id).toBe('task-b');
    });

    it('removes the corresponding score from newScores', async () => {
      component.newTaskDefinitions = [...defaultTasks];
      component.newScores = { ...defaultScores };
      await component.deleteTask('task-a');
      expect(component.newScores['task-a']).toBeUndefined();
    });

    it('does nothing when taskId is not found', async () => {
      component.newTaskDefinitions = [...defaultTasks];
      await component.deleteTask('does-not-exist');
      expect(component.newTaskDefinitions.length).toBe(2);
    });
  });

  describe('editItemDialog()', () => {
    it('populates newArea and newScores from the item', () => {
      component.editItemDialog(makeItem({ area: 'Zone B', scores: { 'task-a': 5, 'task-b': 1 } }));
      expect(component.newArea).toBe('Zone B');
      expect(component.newScores).toEqual({ 'task-a': 5, 'task-b': 1 });
    });

    it('deep copies taskDefinitions so mutating component state does not affect the original item', () => {
      const item = makeItem();
      component.editItemDialog(item);
      component.newTaskDefinitions[0].name = 'MUTATED';
      expect(item.taskDefinitions[0].name).toBe('Remove clutter');
    });

    it('newNotes defaults to empty string when item.notes is undefined', () => {
      component.editItemDialog(makeItem({ notes: undefined }));
      expect(component.newNotes).toBe('');
    });

    it('sets showEditDialog to true', () => {
      component.editItemDialog(makeItem());
      expect(component.showEditDialog).toBeTrue();
    });
  });

  describe('addItem()', () => {
    it('calls service.addAuditItem with newArea, newTaskDefinitions, newScores, newNotes', async () => {
      component.newArea = 'Zone A';
      component.newNotes = 'notes';
      component.newTaskDefinitions = [...defaultTasks];
      component.newScores = { ...defaultScores };
      await component.addItem();
      expect(serviceMock.addAuditItem).toHaveBeenCalledWith('Zone A', defaultTasks, defaultScores, 'notes');
    });

    it('resets form after success', async () => {
      component.newArea = 'Zone A';
      component.newTaskDefinitions = [...defaultTasks];
      await component.addItem();
      expect(component.newArea).toBe('');
      expect(component.newTaskDefinitions).toEqual([]);
    });

    it('sets dialogMode to None after success', async () => {
      component.showAddDialog = true;
      await component.addItem();
      expect(component.showAddDialog).toBeFalse();
    });

    it('sets loadingState to Idle in finally even when service throws', async () => {
      serviceMock.addAuditItem.and.returnValue(Promise.reject(new Error('fail')));
      await component.addItem();
      expect((component as any).loadingState).toBe('idle');
    });
  });

  describe('editItem()', () => {
    it('calls service.editAuditItem with correct arguments', async () => {
      component.selectedItemToEdit = makeItem({ id: 'item-99' });
      component.newArea = 'New Zone';
      component.newNotes = 'updated';
      component.newTaskDefinitions = [...defaultTasks];
      component.newScores = { ...defaultScores };
      await component.editItem();
      expect(serviceMock.editAuditItem).toHaveBeenCalledWith(
        'item-99', 'New Zone', defaultTasks, defaultScores, 'updated'
      );
    });

    it('resets form and closes dialog after success', async () => {
      component.editItemDialog(makeItem());
      await component.editItem();
      expect(component.newArea).toBe('');
      expect(component.showEditDialog).toBeFalse();
      expect(component.selectedItemToEdit).toBeNull();
    });

    it('does not call service when selectedItemToEdit is null', async () => {
      component.selectedItemToEdit = null;
      await component.editItem();
      expect(serviceMock.editAuditItem).not.toHaveBeenCalled();
    });

    it('closes dialog even when selectedItemToEdit is null', async () => {
      component.showEditDialog = true;
      component.selectedItemToEdit = null;
      await component.editItem();
      expect(component.showEditDialog).toBeFalse();
    });

    it('sets loadingState to Idle in finally even when service throws', async () => {
      serviceMock.editAuditItem.and.returnValue(Promise.reject(new Error('fail')));
      component.selectedItemToEdit = makeItem();
      await component.editItem();
      expect((component as any).loadingState).toBe('idle');
    });
  });

  describe('deleteItem()', () => {
    it('calls service.deleteAuditItem with selectedItemToEdit.id', async () => {
      component.selectedItemToEdit = makeItem({ id: 'item-77' });
      await component.deleteItem();
      expect(serviceMock.deleteAuditItem).toHaveBeenCalledWith('item-77');
    });

    it('resets form and closes dialog after success', async () => {
      component.editItemDialog(makeItem());
      await component.deleteItem();
      expect(component.newArea).toBe('');
      expect(component.showEditDialog).toBeFalse();
      expect(component.selectedItemToEdit).toBeNull();
    });

    it('does not call service when selectedItemToEdit is null', async () => {
      component.selectedItemToEdit = null;
      await component.deleteItem();
      expect(serviceMock.deleteAuditItem).not.toHaveBeenCalled();
    });

    it('sets loadingState to Idle in finally even when service throws', async () => {
      serviceMock.deleteAuditItem.and.returnValue(Promise.reject(new Error('fail')));
      component.selectedItemToEdit = makeItem();
      await component.deleteItem();
      expect((component as any).loadingState).toBe('idle');
    });
  });

  describe('onEditDialogClose()', () => {
    it('resets newArea and selectedItemToEdit', () => {
      component.newArea = 'Zone X';
      component.selectedItemToEdit = makeItem();
      component.onEditDialogClose();
      expect(component.newArea).toBe('');
      expect(component.selectedItemToEdit).toBeNull();
    });

    it('resets showAddTaskInline and newTaskName', () => {
      component.showAddTaskInline = true;
      component.newTaskName = 'pending task';
      component.onEditDialogClose();
      expect(component.showAddTaskInline).toBeFalse();
      expect(component.newTaskName).toBe('');
    });
  });

  describe('ngOnDestroy()', () => {
    it('calls liveUpdates.disconnect', () => {
      component.ngOnDestroy();
      expect(liveUpdatesMock.disconnect).toHaveBeenCalled();
    });
  });
});
