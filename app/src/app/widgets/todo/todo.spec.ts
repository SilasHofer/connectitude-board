import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { Todo } from './todo';
import { TodoService } from './service';
import { WidgetLiveUpdatesService } from '../../services/widget-live-updates.service';
import { Task, TodoBoard, User } from './todo.models';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    title: 'Sample Task',
    description: 'A description',
    order: 0,
    assignees: [],
    ...overrides,
  };
}

function makeBoard(): TodoBoard {
  return {
    id: 'board-1',
    name: 'Test Board',
    columns: [
      { id: 'col-1', name: 'To Do', order: 0, tasks: [] },
      { id: 'col-2', name: 'Doing', order: 1, tasks: [] },
      { id: 'col-3', name: 'Done', order: 2, tasks: [] },
    ],
  };
}

describe('Todo', () => {
  let component: Todo;
  let fixture: ComponentFixture<Todo>;
  let boardSubject: BehaviorSubject<TodoBoard | null>;
  let todoMock: jasmine.SpyObj<TodoService>;
  let liveUpdatesMock: jasmine.SpyObj<WidgetLiveUpdatesService>;

  beforeEach(async () => {
    boardSubject = new BehaviorSubject<TodoBoard | null>(null);
    todoMock = jasmine.createSpyObj('TodoService', [
      'loadBoard', 'addTaskToFirstColumn', 'editTask', 'deleteTask',
      'moveTask', 'setPersistenceContext', 'getAvailableUsers', 'setBoard',
    ]);
    (todoMock as any).board$ = boardSubject.asObservable();
    todoMock.loadBoard.and.returnValue(Promise.resolve(null as any));
    todoMock.getAvailableUsers.and.returnValue(Promise.resolve([]));

    liveUpdatesMock = jasmine.createSpyObj('WidgetLiveUpdatesService', ['connectForWidget', 'disconnect']);
    liveUpdatesMock.connectForWidget.and.returnValue(Promise.resolve());
    liveUpdatesMock.disconnect.and.returnValue(Promise.resolve());

    await TestBed.configureTestingModule({
      imports: [Todo],
      schemas: [NO_ERRORS_SCHEMA],
    })
    .overrideProvider(TodoService, { useValue: todoMock })
    .overrideProvider(WidgetLiveUpdatesService, { useValue: liveUpdatesMock })
    .compileComponents();

    fixture = TestBed.createComponent(Todo);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('loading getter', () => {
    it('returns true when loadingState is "loading"', () => {
      (component as any).loadingState = 'loading';
      expect(component.loading).toBeTrue();
    });

    it('returns false when loadingState is "idle"', () => {
      (component as any).loadingState = 'idle';
      expect(component.loading).toBeFalse();
    });

    it('returns false when loadingState is "error"', () => {
      (component as any).loadingState = 'error';
      expect(component.loading).toBeFalse();
    });
  });

  describe('showAddDialog getter/setter', () => {
    it('is false by default', () => {
      expect(component.showAddDialog).toBeFalse();
    });

    it('setter(true) makes getter return true', () => {
      component.showAddDialog = true;
      expect(component.showAddDialog).toBeTrue();
    });

    it('setter(false) makes getter return false', () => {
      component.showAddDialog = true;
      component.showAddDialog = false;
      expect(component.showAddDialog).toBeFalse();
    });

    it('setting showAddDialog true makes showEditDialog false', () => {
      component.showEditDialog = true;
      component.showAddDialog = true;
      expect(component.showEditDialog).toBeFalse();
    });
  });

  describe('showEditDialog getter/setter', () => {
    it('is false by default', () => {
      expect(component.showEditDialog).toBeFalse();
    });

    it('setter(true) makes getter return true', () => {
      component.showEditDialog = true;
      expect(component.showEditDialog).toBeTrue();
    });

    it('setter(false) makes getter return false', () => {
      component.showEditDialog = true;
      component.showEditDialog = false;
      expect(component.showEditDialog).toBeFalse();
    });

    it('setting showEditDialog true makes showAddDialog false', () => {
      component.showAddDialog = true;
      component.showEditDialog = true;
      expect(component.showAddDialog).toBeFalse();
    });
  });

  describe('editTaskDialog(task)', () => {
    it('sets newTaskTitle to the task title', () => {
      component.editTaskDialog(makeTask({ title: 'My Task' }));
      expect(component.newTaskTitle).toBe('My Task');
    });

    it('sets newTaskDescription to the task description', () => {
      component.editTaskDialog(makeTask({ description: 'My desc' }));
      expect(component.newTaskDescription).toBe('My desc');
    });

    it('sets selectedAssignees to a copy of task.assignees', () => {
      const users: User[] = [{ id: 'u1', name: 'Alice' }];
      const task = makeTask({ assignees: users });
      component.editTaskDialog(task);
      expect(component.selectedAssignees).toEqual(users);
      expect(component.selectedAssignees).not.toBe(users);
    });

    it('sets selectedAssignees to [] when task has no assignees', () => {
      component.editTaskDialog(makeTask({ assignees: undefined }));
      expect(component.selectedAssignees).toEqual([]);
    });

    it('sets showEditDialog to true', () => {
      component.editTaskDialog(makeTask());
      expect(component.showEditDialog).toBeTrue();
    });
  });

  describe('onEditDialogClose()', () => {
    beforeEach(() => {
      component.newTaskTitle = 'some title';
      component.newTaskDescription = 'some desc';
      component.selectedAssignees = [{ id: 'u1', name: 'Alice' }];
      (component as any).selectedTaskToEdit = makeTask();
    });

    it('clears newTaskTitle', () => {
      component.onEditDialogClose();
      expect(component.newTaskTitle).toBe('');
    });

    it('clears newTaskDescription', () => {
      component.onEditDialogClose();
      expect(component.newTaskDescription).toBe('');
    });

    it('clears selectedAssignees', () => {
      component.onEditDialogClose();
      expect(component.selectedAssignees).toEqual([]);
    });

    it('sets selectedTaskToEdit to null', () => {
      component.onEditDialogClose();
      expect((component as any).selectedTaskToEdit).toBeNull();
    });
  });

  describe('addTask()', () => {
    beforeEach(() => {
      todoMock.addTaskToFirstColumn.and.returnValue(Promise.resolve({} as any));
      component.newTaskTitle = 'New Task';
      component.newTaskDescription = 'Desc';
      component.selectedAssignees = [{ id: 'u1', name: 'Alice' }];
      component.showAddDialog = true;
    });

    it('calls todoService.addTaskToFirstColumn with title, description, and assignees', async () => {
      await component.addTask();
      expect(todoMock.addTaskToFirstColumn).toHaveBeenCalledWith(
        'New Task', 'Desc', [{ id: 'u1', name: 'Alice' }]
      );
    });

    it('resets the form after successful add', async () => {
      await component.addTask();
      expect(component.newTaskTitle).toBe('');
      expect(component.newTaskDescription).toBe('');
      expect(component.selectedAssignees).toEqual([]);
    });

    it('closes the dialog after successful add', async () => {
      await component.addTask();
      expect(component.showAddDialog).toBeFalse();
    });

    it('sets loadingState to idle in finally block even on error', async () => {
      todoMock.addTaskToFirstColumn.and.returnValue(Promise.reject(new Error('fail')));
      await component.addTask();
      expect(component.loading).toBeFalse();
    });
  });

  describe('editTask()', () => {
    beforeEach(() => {
      todoMock.editTask.and.returnValue(Promise.resolve({} as any));
    });

    it('does not call todoService.editTask when selectedTaskToEdit is null', async () => {
      (component as any).selectedTaskToEdit = null;
      await component.editTask();
      expect(todoMock.editTask).not.toHaveBeenCalled();
    });

    it('calls todoService.editTask with task id and form values', async () => {
      (component as any).selectedTaskToEdit = makeTask({ id: 'task-42' });
      component.newTaskTitle = 'Updated Title';
      component.newTaskDescription = 'Updated Desc';
      component.selectedAssignees = [];
      await component.editTask();
      expect(todoMock.editTask).toHaveBeenCalledWith('task-42', 'Updated Title', 'Updated Desc', []);
    });

    it('resets the form after successful edit', async () => {
      (component as any).selectedTaskToEdit = makeTask();
      component.newTaskTitle = 'Title';
      await component.editTask();
      expect(component.newTaskTitle).toBe('');
    });

    it('closes the dialog after successful edit', async () => {
      (component as any).selectedTaskToEdit = makeTask();
      component.showEditDialog = true;
      await component.editTask();
      expect(component.showEditDialog).toBeFalse();
    });

    it('sets loadingState to idle in finally block even on error', async () => {
      (component as any).selectedTaskToEdit = makeTask();
      todoMock.editTask.and.returnValue(Promise.reject(new Error('fail')));
      await component.editTask();
      expect(component.loading).toBeFalse();
    });
  });

  describe('deleteTask()', () => {
    beforeEach(() => {
      todoMock.deleteTask.and.returnValue(Promise.resolve());
    });

    it('does not call todoService.deleteTask when selectedTaskToEdit is null', async () => {
      (component as any).selectedTaskToEdit = null;
      await component.deleteTask();
      expect(todoMock.deleteTask).not.toHaveBeenCalled();
    });

    it('calls todoService.deleteTask with the task id', async () => {
      (component as any).selectedTaskToEdit = makeTask({ id: 'task-99' });
      await component.deleteTask();
      expect(todoMock.deleteTask).toHaveBeenCalledWith('task-99');
    });

    it('resets the form after successful delete', async () => {
      (component as any).selectedTaskToEdit = makeTask();
      component.newTaskTitle = 'Title';
      await component.deleteTask();
      expect(component.newTaskTitle).toBe('');
    });

    it('closes the dialog after successful delete', async () => {
      (component as any).selectedTaskToEdit = makeTask();
      component.showEditDialog = true;
      await component.deleteTask();
      expect(component.showEditDialog).toBeFalse();
    });

    it('sets loadingState to idle in finally block even on error', async () => {
      (component as any).selectedTaskToEdit = makeTask();
      todoMock.deleteTask.and.returnValue(Promise.reject(new Error('fail')));
      await component.deleteTask();
      expect(component.loading).toBeFalse();
    });
  });

  describe('board$ subscription', () => {
    it('updates component.board when board$ emits a board', () => {
      const board = makeBoard();
      boardSubject.next(board);
      expect(component.board).toBe(board);
    });

    it('sets loadingState to idle after board$ emits', () => {
      (component as any).loadingState = 'loading';
      boardSubject.next(makeBoard());
      expect(component.loading).toBeFalse();
    });
  });

  describe('ngOnDestroy()', () => {
    it('calls liveUpdates.disconnect()', () => {
      component.ngOnDestroy();
      expect(liveUpdatesMock.disconnect).toHaveBeenCalled();
    });
  });
});
