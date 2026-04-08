import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { BoardSettings } from './board-settings';
import { ApiService } from '../services/api.service';
import { LayoutSelectionService } from '../services/layout-selection.service';

describe('BoardSettings', () => {
  let component: BoardSettings;
  let fixture: ComponentFixture<BoardSettings>;
  let apiService: jasmine.SpyObj<ApiService>;

  beforeEach(async () => {
    apiService = jasmine.createSpyObj<ApiService>('ApiService', [
      'getNodeByTypeAndId',
      'getLayouts',
      'updateLayout',
    ]);

    apiService.getNodeByTypeAndId.and.returnValue(
      of({
        id: 7,
        name: 'Production Board',
        roomId: 2,
        room: null,
        layouts: [{ id: 10, name: 'Layout A', boardId: 7, board: null }],
      } as any)
    );
    apiService.getLayouts.and.returnValue(
      of([
        { id: 10, name: 'layout-a', displayName: 'Layout A', widgets: [] },
        { id: 11, name: 'layout-b', displayName: 'Layout B', widgets: [] },
      ])
    );
    apiService.updateLayout.and.returnValue(of({} as any));

    await TestBed.configureTestingModule({
      imports: [BoardSettings],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ type: 'board', id: '7' })),
          },
        },
        {
          provide: ApiService,
          useValue: apiService,
        },
        {
          provide: Router,
          useValue: {
            navigate: jasmine.createSpy('navigate'),
          },
        },
        {
          provide: LayoutSelectionService,
          useValue: {
            getSelectedBoard: () => ({ boardId: '7', boardName: 'Production Board' }),
            setSelectedBoard: () => undefined,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BoardSettings);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('disables already added layouts in the picker', () => {
    expect(component.currentLayoutIds).toEqual([10]);
  });
});
