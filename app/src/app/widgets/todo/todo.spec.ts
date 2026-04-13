import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Todo } from './todo';
import { ApiService } from '../../services/api.service';

describe('Todo', () => {
  let component: Todo;
  let fixture: ComponentFixture<Todo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Todo],
      providers: [
        { provide: ApiService, useValue: { updateLayout: () => ({ subscribe() {} }), createLayout: () => ({ subscribe() {} }) } }
      ]
    })
      .compileComponents();

    fixture = TestBed.createComponent(Todo);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
