import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { FiveSService } from './service';
import { WidgetStateService } from '../../services/widget-state.service';
import { AuditItem, FiveSBoard, TaskDefinition } from './five-s';

describe('FiveSService', () => {
  let service: FiveSService;
  let stateMock: jasmine.SpyObj<WidgetStateService>;

  const defaultScores: Record<string, number> = { 'task-a': 4, 'task-b': 3 };

  const defaultTasks: TaskDefinition[] = [
    { id: 'task-a', name: 'Remove clutter', category: 'sort', order: 0 },
    { id: 'task-b', name: 'Label items', category: 'setInOrder', order: 0 },
  ];

  beforeEach(() => {
    stateMock = jasmine.createSpyObj('WidgetStateService', ['get', 'save']);
    stateMock.get.and.returnValue(of(null));
    stateMock.save.and.returnValue(of(null));

    TestBed.configureTestingModule({
      providers: [
        FiveSService,
        { provide: WidgetStateService, useValue: stateMock },
      ],
    });

    service = TestBed.inject(FiveSService);
    service.init('b-1', 'w-1');
  });

  function seedBoard(items: AuditItem[] = []): void {
    service.setBoard({ id: 'w-1', name: '5S Audit Board', auditItems: items });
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

  describe('init()', () => {
    it('passes boardId and widgetId to subsequent API calls', async () => {
      service.init('my-board', 'my-widget');
      await service.loadBoard();
      expect(stateMock.get).toHaveBeenCalledWith('five-s-custom-tasks', 'my-board', 'my-widget');
    });
  });

  describe('getBoard$()', () => {
    it('emits null initially', () => {
      let emitted: any = 'not-set';
      service.getBoard$().subscribe(b => (emitted = b));
      expect(emitted).toBeNull();
    });

    it('emits the board after setBoard is called', () => {
      let emitted: any = null;
      service.getBoard$().subscribe(b => (emitted = b));
      seedBoard();
      expect(emitted?.id).toBe('w-1');
    });
  });

  describe('loadBoard()', () => {
    it('falls back to default board when API returns null', async () => {
      stateMock.get.and.returnValue(of(null));
      const board = await service.loadBoard();
      expect(board).toEqual({ id: 'w-1', name: '5S Audit Board', auditItems: [] });
    });

    it('falls back to default when saved object has no auditItems', async () => {
      stateMock.get.and.returnValue(of({ id: 'old' } as any));
      const board = await service.loadBoard();
      expect(board.auditItems).toEqual([]);
    });

    it('uses the saved board when it has auditItems', async () => {
      const saved: FiveSBoard = { id: 'w-1', name: '5S Audit Board', auditItems: [makeItem()] };
      stateMock.get.and.returnValue(of(saved));
      const board = await service.loadBoard();
      expect(board.auditItems.length).toBe(1);
    });

    it('converts date strings in auditItems to Date objects', async () => {
      const saved: FiveSBoard = {
        id: 'w-1', name: '5S Audit Board',
        auditItems: [makeItem({ date: '2026-03-10' as any })],
      };
      stateMock.get.and.returnValue(of(saved));
      const board = await service.loadBoard();
      expect(board.auditItems[0].date).toBeInstanceOf(Date);
    });

    it('emits the loaded board on getBoard$()', async () => {
      let emitted: any = null;
      service.getBoard$().subscribe(b => (emitted = b));
      await service.loadBoard();
      expect(emitted).not.toBeNull();
    });

    it('returns the board as the Promise value', async () => {
      const result = await service.loadBoard();
      expect(result.auditItems).toBeDefined();
    });
  });

  describe('setBoard()', () => {
    it('emits the board on getBoard$()', () => {
      let emitted: any = null;
      service.getBoard$().subscribe(b => (emitted = b));
      service.setBoard({ id: 'w-1', name: '5S Audit Board', auditItems: [] });
      expect(emitted?.id).toBe('w-1');
    });

    it('converts string dates on items to Date objects', () => {
      let emitted: any = null;
      service.getBoard$().subscribe(b => (emitted = b));
      service.setBoard({ id: 'w-1', name: '5S Audit Board', auditItems: [makeItem({ date: '2026-01-01' as any })] });
      expect(emitted.auditItems[0].date).toBeInstanceOf(Date);
    });

    it('does not call widgetStateService.save', () => {
      service.setBoard({ id: 'w-1', name: '5S Audit Board', auditItems: [] });
      expect(stateMock.save).not.toHaveBeenCalled();
    });
  });

  describe('addAuditItem()', () => {
    it('does nothing when board is null', async () => {
      await service.addAuditItem('Zone A', defaultTasks, defaultScores);
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('appends the new item with correct area and scores', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems.length).toBe(1);
      expect(board.auditItems[0].area).toBe('Zone A');
      expect(board.auditItems[0].scores).toEqual(defaultScores);
    });

    it('stores a deep copy of taskDefinitions so external mutation does not affect saved item', async () => {
      seedBoard();
      const tasks = [{ id: 'task-x', name: 'Check', category: 'sort' as const, order: 0 }];
      await service.addAuditItem('Zone A', tasks, { 'task-x': 4 });
      tasks[0].name = 'MUTATED';
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].taskDefinitions[0].name).toBe('Check');
    });

    it('item id is prefixed with item-', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].id).toMatch(/^item-/);
    });

    it('item date is a Date instance', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].date).toBeInstanceOf(Date);
    });

    it('item notes is undefined when not provided', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].notes).toBeUndefined();
    });

    it('stores a snapshot of scores so external mutation does not corrupt the saved item', async () => {
      seedBoard();
      const scores = { 'task-a': 4, 'task-b': 3 };
      await service.addAuditItem('Zone A', defaultTasks, scores);
      scores['task-a'] = 99;
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].scores['task-a']).toBe(4);
    });

    it('appends to a non-empty board without replacing existing items', async () => {
      seedBoard([makeItem({ id: 'item-existing', area: 'Existing' })]);
      await service.addAuditItem('New Zone', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems.length).toBe(2);
      expect(board.auditItems[0].id).toBe('item-existing');
      expect(board.auditItems[1].area).toBe('New Zone');
    });

    it('calls widgetStateService.save with the updated board', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultTasks, defaultScores, 'note');
      expect(stateMock.save).toHaveBeenCalledWith('five-s-custom-tasks', 'b-1', 'w-1', jasmine.any(Object));
    });
  });

  describe('editAuditItem()', () => {
    it('does nothing when board is null', async () => {
      await service.editAuditItem('item-1', 'Zone B', defaultTasks, defaultScores);
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('updates area, taskDefinitions, scores, and notes on the matching item', async () => {
      seedBoard([makeItem({ id: 'item-1', area: 'Old Area' })]);
      const newScores = { 'task-a': 1, 'task-b': 2 };
      const newTasks = [{ id: 'task-a', name: 'Renamed', category: 'sort' as const, order: 0 }];
      await service.editAuditItem('item-1', 'New Area', newTasks, newScores, 'updated note');
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      const item = board.auditItems[0];
      expect(item.area).toBe('New Area');
      expect(item.scores).toEqual(newScores);
      expect(item.notes).toBe('updated note');
      expect(item.taskDefinitions[0].name).toBe('Renamed');
    });

    it('stores a deep copy of taskDefinitions so external mutation does not affect saved item', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      const tasks = [{ id: 'task-a', name: 'Original', category: 'sort' as const, order: 0 }];
      await service.editAuditItem('item-1', 'Zone A', tasks, defaultScores);
      tasks[0].name = 'MUTATED';
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].taskDefinitions[0].name).toBe('Original');
    });

    it('resets the item date to a new Date on edit', async () => {
      seedBoard([makeItem({ id: 'item-1', date: new Date('2020-01-01') })]);
      await service.editAuditItem('item-1', 'Zone A', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].date.getFullYear()).toBeGreaterThanOrEqual(2026);
    });

    it('stores a snapshot of scores on edit so external mutation does not corrupt the saved item', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      const newScores = { 'task-a': 1, 'task-b': 2 };
      await service.editAuditItem('item-1', 'Zone A', defaultTasks, newScores);
      newScores['task-a'] = 99;
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].scores['task-a']).toBe(1);
    });

    it('only modifies the matching item when board has multiple items', async () => {
      seedBoard([
        makeItem({ id: 'item-1', area: 'Target' }),
        makeItem({ id: 'item-2', area: 'Bystander' }),
      ]);
      await service.editAuditItem('item-1', 'Updated', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].area).toBe('Updated');
      expect(board.auditItems[1].area).toBe('Bystander');
    });

    it('still calls save when itemId is not found (documents current behavior)', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      await service.editAuditItem('does-not-exist', 'Zone B', defaultTasks, defaultScores);
      expect(stateMock.save).toHaveBeenCalled();
    });

    it('leaves auditItems unchanged when itemId is not found', async () => {
      seedBoard([makeItem({ id: 'item-1', area: 'Original' })]);
      await service.editAuditItem('does-not-exist', 'Changed', defaultTasks, defaultScores);
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems[0].area).toBe('Original');
    });
  });

  describe('deleteAuditItem()', () => {
    it('does nothing when board is null', async () => {
      await service.deleteAuditItem('item-1');
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('removes the matching item', async () => {
      seedBoard([makeItem({ id: 'item-1' }), makeItem({ id: 'item-2', area: 'Other' })]);
      await service.deleteAuditItem('item-1');
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems.length).toBe(1);
      expect(board.auditItems[0].id).toBe('item-2');
    });

    it('still calls save when itemId is not found', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      await service.deleteAuditItem('does-not-exist');
      expect(stateMock.save).toHaveBeenCalled();
    });

    it('leaves auditItems unchanged when itemId is not found', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      await service.deleteAuditItem('does-not-exist');
      let board: any = null;
      service.getBoard$().subscribe(b => (board = b));
      expect(board.auditItems.length).toBe(1);
    });
  });
});
