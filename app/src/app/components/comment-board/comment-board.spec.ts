import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CommentBoardComponent } from './comment-board';

describe('CommentBoard', () => {
  let component: CommentBoardComponent;
  let fixture: ComponentFixture<CommentBoardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CommentBoardComponent]
    })
      .compileComponents();

    fixture = TestBed.createComponent(CommentBoardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
