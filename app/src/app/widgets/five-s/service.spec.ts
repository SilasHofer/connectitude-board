import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { FiveSService } from './service';
import { WidgetStateService } from '../../services/widget-state.service';
import { AuditItem, FiveSBoard } from './five-s';

describe('FiveSService', () => {
  let service: FiveSService;
  let stateMock: jasmine.SpyObj<WidgetStateService>;

  const defaultScores: AuditItem['scores'] = {
    sort: 4, setInOrder: 3, shine: 5, standardize: 2, sustain: 4,
  };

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

  /** Pre-loads a board into boardSubject without hitting the API. */
  function seedBoard(items: AuditItem[] = []): void {
    service.setBoard({ id: '1', name: '5S', auditItems: items });
  }

  function makeItem(overrides: Partial<AuditItem> = {}): AuditItem {
    return {
      id: 'item-1',
      area: 'Storage',
      scores: { ...defaultScores },
      date: new Date('2026-01-15'),
      ...overrides,
    };
  }


  describe('init()', () => {
    it('passes the boardId and widgetId set by init to subsequent API calls', async () => {
      service.init('my-board', 'my-widget');
      await service.loadBoard();
      expect(stateMock.get).toHaveBeenCalledWith('five-s', 'my-board', 'my-widget');
    });
  });

  describe('loadBoard()', () => {
    it('falls back to an empty default board when API returns null', async () => {
      stateMock.get.and.returnValue(of(null));
      const board = await service.loadBoard();
      expect(board).toEqual({ id: '1', name: '5S', auditItems: [] });
    });

    it('falls back to default when saved object has no auditItems property', async () => {
      stateMock.get.and.returnValue(of({ id: '99', name: 'old' } as any));
      const board = await service.loadBoard();
      expect(board.auditItems).toEqual([]);
    });

    it('uses the saved board when it has auditItems', async () => {
      const saved: FiveSBoard = { id: '5', name: 'Saved', auditItems: [makeItem()] };
      stateMock.get.and.returnValue(of(saved));
      const board = await service.loadBoard();
      expect(board.id).toBe('5');
      expect(board.auditItems.length).toBe(1);
    });

    it('converts date strings in auditItems to Date objects', async () => {
      const saved: FiveSBoard = {
        id: '1', name: '5S',
        auditItems: [makeItem({ date: '2026-03-10' as any })],
      };
      stateMock.get.and.returnValue(of(saved));
      const board = await service.loadBoard();
      expect(board.auditItems[0].date).toBeInstanceOf(Date);
    });

    it('emits the loaded board on board$', async () => {
      let emitted: FiveSBoard | null = null;
      service.board$.subscribe(b => (emitted = b));
      await service.loadBoard();
      expect(emitted).not.toBeNull();
      expect((emitted as any).auditItems).toBeDefined();
    });

    it('returns the board as the Promise value', async () => {
      const result = await service.loadBoard();
      expect(result).toBeTruthy();
      expect(result.auditItems).toBeDefined();
    });
  });

  describe('setBoard()', () => {
    it('emits the board on board$', () => {
      let emitted: any = null;
      service.board$.subscribe(b => (emitted = b));
      service.setBoard({ id: '1', name: '5S', auditItems: [] });
      expect(emitted?.id).toBe('1');
    });

    it('converts string dates on items to Date objects', () => {
      let emitted: any = null;
      service.board$.subscribe(b => (emitted = b));
      service.setBoard({ id: '1', name: '5S', auditItems: [makeItem({ date: '2026-01-01' as any })] });
      expect((emitted as any).auditItems[0].date).toBeInstanceOf(Date);
    });

    it('does not call widgetStateService.save', () => {
      service.setBoard({ id: '1', name: '5S', auditItems: [] });
      expect(stateMock.save).not.toHaveBeenCalled();
    });
  });


  describe('addAuditItem()', () => {
    it('does nothing when board is null (init called but loadBoard not yet called)', async () => {
      await service.addAuditItem('Zone A', defaultScores);
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('appends the new item to auditItems', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems.length).toBe(1);
      expect((board as any).auditItems[0].area).toBe('Zone A');
    });

    it('stores the provided scores on the new item', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems[0].scores).toEqual(defaultScores);
    });

    it('item id is a non-empty string prefixed with "item-"', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems[0].id).toMatch(/^item-/);
    });

    it('item date is a Date instance', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems[0].date).toBeInstanceOf(Date);
    });

    it('item notes is undefined when not provided', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems[0].notes).toBeUndefined();
    });

    it('stores a snapshot of scores so external mutation does not corrupt the saved item', async () => {
      seedBoard();
      const scores = { sort: 4, setInOrder: 3, shine: 5, standardize: 2, sustain: 4 };
      await service.addAuditItem('Zone A', scores);
      scores.sort = 99;
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect(board.auditItems[0].scores.sort).toBe(4);
    });

    it('appends to a non-empty board without replacing existing items', async () => {
      seedBoard([makeItem({ id: 'item-existing', area: 'Existing' })]);
      await service.addAuditItem('New Zone', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect(board.auditItems.length).toBe(2);
      expect(board.auditItems[0].id).toBe('item-existing');
      expect(board.auditItems[1].area).toBe('New Zone');
    });

    it('calls widgetStateService.save with the updated board', async () => {
      seedBoard();
      await service.addAuditItem('Zone A', defaultScores, 'some notes');
      expect(stateMock.save).toHaveBeenCalledWith('five-s', 'b-1', 'w-1', jasmine.any(Object));
    });

    it('emits the updated board on board$ after save', async () => {
      seedBoard();
      const emitted: (FiveSBoard | null)[] = [];
      service.board$.subscribe(b => emitted.push(b));
      await service.addAuditItem('Zone A', defaultScores);
      const last = emitted[emitted.length - 1];
      expect(last?.auditItems.length).toBe(1);
    });
  });


  describe('editAuditItem()', () => {
    it('does nothing when board is null', async () => {
      await service.editAuditItem('item-1', 'Zone B', defaultScores);
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('updates area, scores, and notes on the matching item', async () => {
      seedBoard([makeItem({ id: 'item-1', area: 'Old Area' })]);
      const newScores = { sort: 1, setInOrder: 1, shine: 1, standardize: 1, sustain: 1 };
      await service.editAuditItem('item-1', 'New Area', newScores, 'updated note');
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      const item = (board as any).auditItems[0];
      expect(item.area).toBe('New Area');
      expect(item.scores).toEqual(newScores);
      expect(item.notes).toBe('updated note');
    });

    it('resets the item date to a new Date on edit', async () => {
      const old = makeItem({ id: 'item-1', date: new Date('2020-01-01') });
      seedBoard([old]);
      await service.editAuditItem('item-1', 'Zone A', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      const updated = (board as any).auditItems[0].date as Date;
      expect(updated.getFullYear()).toBeGreaterThanOrEqual(2026);
    });

    it('stores a snapshot of scores on edit so external mutation does not corrupt the saved item', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      const newScores = { sort: 1, setInOrder: 1, shine: 1, standardize: 1, sustain: 1 };
      await service.editAuditItem('item-1', 'Zone A', newScores);
      newScores.sort = 99;
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect(board.auditItems[0].scores.sort).toBe(1);
    });

    it('only modifies the matching item when board has multiple items', async () => {
      seedBoard([
        makeItem({ id: 'item-1', area: 'Target' }),
        makeItem({ id: 'item-2', area: 'Bystander' }),
      ]);
      await service.editAuditItem('item-1', 'Updated', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect(board.auditItems[0].area).toBe('Updated');
      expect(board.auditItems[1].area).toBe('Bystander');
    });

    it('still calls save when itemId is not found (documents current behavior)', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      await service.editAuditItem('does-not-exist', 'Zone B', defaultScores);
      expect(stateMock.save).toHaveBeenCalled();
    });

    it('leaves auditItems unchanged when itemId is not found', async () => {
      const item = makeItem({ id: 'item-1', area: 'Original' });
      seedBoard([item]);
      await service.editAuditItem('does-not-exist', 'Changed', defaultScores);
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems[0].area).toBe('Original');
    });
  });


  describe('deleteAuditItem()', () => {
    it('does nothing when board is null', async () => {
      await service.deleteAuditItem('item-1');
      expect(stateMock.save).not.toHaveBeenCalled();
    });

    it('removes the matching item from auditItems', async () => {
      seedBoard([makeItem({ id: 'item-1' }), makeItem({ id: 'item-2', area: 'Other' })]);
      await service.deleteAuditItem('item-1');
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems.length).toBe(1);
      expect((board as any).auditItems[0].id).toBe('item-2');
    });

    it('still calls save when itemId is not found (documents current behavior)', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      await service.deleteAuditItem('does-not-exist');
      expect(stateMock.save).toHaveBeenCalled();
    });

    it('leaves auditItems unchanged when itemId is not found', async () => {
      seedBoard([makeItem({ id: 'item-1' })]);
      await service.deleteAuditItem('does-not-exist');
      let board: any = null;
      service.board$.subscribe(b => (board = b));
      expect((board as any).auditItems.length).toBe(1);
    });
  });
});
