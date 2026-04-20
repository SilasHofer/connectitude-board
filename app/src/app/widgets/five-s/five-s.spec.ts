import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { FiveS } from './five-s';
import { FiveSService } from './service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import { AuditItem, FiveSBoard } from './five-s';

describe('FiveS', () => {
  let component: FiveS;
  let fixture: ComponentFixture<FiveS>;
  let boardSubject: BehaviorSubject<FiveSBoard | null>;
  let serviceMock: jasmine.SpyObj<FiveSService>;
  let liveUpdatesMock: { connectForWidget: jasmine.Spy; disconnect: jasmine.Spy };

  const defaultScores = { sort: 4, setInOrder: 3, shine: 5, standardize: 2, sustain: 4 };

  beforeEach(async () => {
    boardSubject = new BehaviorSubject<FiveSBoard | null>(null);

    serviceMock = jasmine.createSpyObj(
      'FiveSService',
      ['init', 'loadBoard', 'setBoard', 'addAuditItem', 'editAuditItem', 'deleteAuditItem'],
      { board$: boardSubject.asObservable() }
    );
    serviceMock.loadBoard.and.returnValue(Promise.resolve({ id: '1', name: '5S', auditItems: [] }));
    serviceMock.addAuditItem.and.returnValue(Promise.resolve());
    serviceMock.editAuditItem.and.returnValue(Promise.resolve());
    serviceMock.deleteAuditItem.and.returnValue(Promise.resolve());

    liveUpdatesMock = {
      connectForWidget: jasmine.createSpy('connectForWidget').and.returnValue(Promise.resolve()),
      disconnect: jasmine.createSpy('disconnect').and.returnValue(Promise.resolve()),
    };

    await TestBed.configureTestingModule({ imports: [FiveS] })
      .overrideComponent(FiveS, {
        remove: { providers: [FiveSService, WidgetLiveUpdatesService] },
        add: {
          providers: [
            { provide: FiveSService, useValue: serviceMock },
            { provide: WidgetLiveUpdatesService, useValue: liveUpdatesMock },
          ],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(FiveS);
    component = fixture.componentInstance;
  });

  /** Set signal inputs and trigger ngOnInit. */
  function init(overrides: { boardId?: string; widgetId?: string } = {}) {
    fixture.componentRef.setInput('boardId', overrides.boardId ?? 'b-1');
    fixture.componentRef.setInput('widgetId', overrides.widgetId ?? 'w-1');
    fixture.detectChanges();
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

  describe('ngOnInit()', () => {
    it('calls service.init with the boardId and widgetId inputs', () => {
      init({ boardId: 'my-board', widgetId: 'my-widget' });
      expect(serviceMock.init).toHaveBeenCalledWith('my-board', 'my-widget');
    });

    it('calls liveUpdates.connectForWidget with widgetType five-s', () => {
      init();
      expect(liveUpdatesMock.connectForWidget).toHaveBeenCalledWith(
        jasmine.objectContaining({ widgetType: 'five-s', boardId: 'b-1', widgetId: 'w-1' })
      );
    });

    it('updates component.board when board$ emits', () => {
      init();
      const board: FiveSBoard = { id: '42', name: '5S', auditItems: [] };
      boardSubject.next(board);
      expect(component.board?.id).toBe('42');
    });

    it('sets loadingState to Error when loadBoard rejects', async () => {
      serviceMock.loadBoard.and.returnValue(Promise.reject(new Error('network fail')));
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
    it('returns correct sum for defaultScores', () => {
      expect(component.calculateTotal(makeItem())).toBe(18); // 4+3+5+2+4
    });

    it('returns 5 for all-1 scores (min)', () => {
      const item = makeItem({ scores: { sort: 1, setInOrder: 1, shine: 1, standardize: 1, sustain: 1 } });
      expect(component.calculateTotal(item)).toBe(5);
    });

    it('returns 25 for all-5 scores (max)', () => {
      const item = makeItem({ scores: { sort: 5, setInOrder: 5, shine: 5, standardize: 5, sustain: 5 } });
      expect(component.calculateTotal(item)).toBe(25);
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

    it('3 is medium not poor, 4 is good not medium', () => {
      expect(component.getScoreColor(3)).not.toBe('score-poor');
      expect(component.getScoreColor(4)).not.toBe('score-medium');
    });
  });

  describe('getTotalColor()', () => {
    it('returns total-good for 20 (80%) and total-medium for 19', () => {
      expect(component.getTotalColor(20)).toBe('total-good');
      expect(component.getTotalColor(19)).toBe('total-medium');
    });

    it('returns total-medium for 15 (60%) and total-poor for 14', () => {
      expect(component.getTotalColor(15)).toBe('total-medium');
      expect(component.getTotalColor(14)).toBe('total-poor');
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

    it('setting false after true returns getter to false', () => {
      component.showAddDialog = true;
      component.showAddDialog = false;
      expect(component.showAddDialog).toBeFalse();
    });
  });

  describe('showEditDialog getter/setter', () => {
    it('setting true makes the getter return true and showAddDialog false', () => {
      component.showEditDialog = true;
      expect(component.showEditDialog).toBeTrue();
      expect(component.showAddDialog).toBeFalse();
    });

    it('showEditDialog and showAddDialog are mutually exclusive', () => {
      component.showEditDialog = true;
      component.showAddDialog = true;
      expect(component.showEditDialog).toBeFalse();
    });
  });

  describe('editItemDialog()', () => {
    it('populates newArea and newScores from the item', () => {
      component.editItemDialog(makeItem({ area: 'Zone B' }));
      expect(component.newArea).toBe('Zone B');
      expect(component.newScores).toEqual(defaultScores);
    });

    it('newNotes defaults to empty string when item.notes is undefined', () => {
      component.editItemDialog(makeItem({ notes: undefined }));
      expect(component.newNotes).toBe('');
    });

    it('sets newNotes from item.notes when present', () => {
      component.editItemDialog(makeItem({ notes: 'clean weekly' }));
      expect(component.newNotes).toBe('clean weekly');
    });

    it('sets selectedItemToEdit to the item', () => {
      const item = makeItem();
      component.editItemDialog(item);
      expect(component.selectedItemToEdit).toBe(item);
    });

    it('sets showEditDialog to true', () => {
      component.editItemDialog(makeItem());
      expect(component.showEditDialog).toBeTrue();
    });
  });

  describe('addItem()', () => {
    it('calls service.addAuditItem with current newArea, newScores, newNotes', async () => {
      component.newArea = 'Zone A';
      component.newNotes = 'some notes';
      component.newScores = { ...defaultScores };
      await component.addItem();
      expect(serviceMock.addAuditItem).toHaveBeenCalledWith('Zone A', defaultScores, 'some notes');
    });

    it('resets newArea to empty string after success', async () => {
      component.newArea = 'Zone A';
      await component.addItem();
      expect(component.newArea).toBe('');
    });

    it('sets showAddDialog to false after success', async () => {
      component.showAddDialog = true;
      await component.addItem();
      expect(component.showAddDialog).toBeFalse();
    });

    it('sets loadingState to Idle in finally even when service throws', async () => {
      serviceMock.addAuditItem.and.returnValue(Promise.reject(new Error('save failed')));
      await component.addItem();
      expect((component as any).loadingState).toBe('idle');
    });
  });

  describe('editItem()', () => {
    it('calls service.editAuditItem with selectedItemToEdit.id and form values', async () => {
      component.selectedItemToEdit = makeItem({ id: 'item-99' });
      component.newArea = 'New Zone';
      component.newNotes = 'updated';
      component.newScores = { ...defaultScores };
      await component.editItem();
      expect(serviceMock.editAuditItem).toHaveBeenCalledWith('item-99', 'New Zone', defaultScores, 'updated');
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
  });

  describe('onEditDialogClose()', () => {
    it('resets newArea to empty string', () => {
      component.newArea = 'Zone X';
      component.onEditDialogClose();
      expect(component.newArea).toBe('');
    });

    it('resets selectedItemToEdit to null', () => {
      component.selectedItemToEdit = makeItem();
      component.onEditDialogClose();
      expect(component.selectedItemToEdit).toBeNull();
    });
  });

  describe('ngOnDestroy()', () => {
    it('calls liveUpdates.disconnect', () => {
      component.ngOnDestroy();
      expect(liveUpdatesMock.disconnect).toHaveBeenCalled();
    });
  });
});
