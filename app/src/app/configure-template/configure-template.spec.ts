import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';

import { ConfigureTemplateComponent } from './configure-template';
import { ApiService } from '../services/api.service';
import { LayoutSelectionService } from '../services/layout-selection.service';
import { OpenLayoutsService } from '../services/localstorage.service';
import { PendingWidgetService } from '../services/pending-widget.service';

describe('ConfigureTemplateComponent', () => {
  let component: ConfigureTemplateComponent;
  let fixture: ComponentFixture<ConfigureTemplateComponent>;
  let router: jasmine.SpyObj<Router>;
  let apiService: jasmine.SpyObj<ApiService>;
  let layoutSelectionService: jasmine.SpyObj<LayoutSelectionService>;
  let openLayoutsService: jasmine.SpyObj<OpenLayoutsService>;
  let pendingWidgetService: jasmine.SpyObj<PendingWidgetService>;
  let location: jasmine.SpyObj<Location>;

  beforeEach(async () => {
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    apiService = jasmine.createSpyObj<ApiService>('ApiService', ['createLayout']);
    layoutSelectionService = jasmine.createSpyObj<LayoutSelectionService>('LayoutSelectionService', ['getSelectedBoard']);
    openLayoutsService = jasmine.createSpyObj<OpenLayoutsService>('OpenLayoutsService', ['addLayout']);
    pendingWidgetService = jasmine.createSpyObj<PendingWidgetService>('PendingWidgetService', ['enqueue', 'saveLastLayoutId']);
    location = jasmine.createSpyObj<Location>('Location', ['back']);

    await TestBed.configureTestingModule({
      imports: [ConfigureTemplateComponent],
      providers: [
        { provide: Router, useValue: router },
        { provide: ApiService, useValue: apiService },
        { provide: LayoutSelectionService, useValue: layoutSelectionService },
        { provide: OpenLayoutsService, useValue: openLayoutsService },
        { provide: PendingWidgetService, useValue: pendingWidgetService },
        { provide: Location, useValue: location },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ name: 'Team Tasks' }),
            },
          },
        },
      ]
    })
    .compileComponents();

    layoutSelectionService.getSelectedBoard.and.returnValue({ boardId: '7', boardName: 'Production Board' });
    apiService.createLayout.and.returnValue(of({ id: 99, name: 'Team Tasks - 2026-04-29T00-00-00-000Z' } as any));

    fixture = TestBed.createComponent(ConfigureTemplateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load the selected template from the route', () => {
    expect(component.template?.name).toBe('Team Tasks');
    expect(component.templateWidgets.length).toBe(3);
  });

  it('should enqueue widgets into a new layout on the selected board and register with navbar', () => {
    component.configureAndAdd();

    expect(apiService.createLayout).toHaveBeenCalledWith(jasmine.objectContaining({
      name: jasmine.stringMatching(/^Team Tasks - /),
      displayName: jasmine.stringMatching(/^Team Tasks - /),
      boardIds: [7],
      widgets: [],
    }));
    expect(pendingWidgetService.saveLastLayoutId).toHaveBeenCalledWith('99');
    expect(openLayoutsService.addLayout).toHaveBeenCalledWith(jasmine.objectContaining({
      id: '99',
      name: jasmine.stringMatching(/^Team Tasks - /),
    }));
    expect(pendingWidgetService.enqueue).toHaveBeenCalledTimes(3);
    expect(pendingWidgetService.enqueue).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'todo',
      posX: 0,
      posY: 0,
      defaultW: 20,
      defaultH: 6,
      layoutId: '99',
    }));
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard', '99']);
  });

  it('should use the current template widget positions and sizes', () => {
    const productionOverview = component.templates.find(t => t.name === 'Production Overview');
    const standupLayout = component.templates.find(t => t.name === 'Standup Layout');

    expect(productionOverview?.widgets?.map(widget => widget.slug)).toEqual([
      'produced-units-yesterday',
      'calendar-quality',
      'calendar-cost',
      'calendar-delivery',
    ]);
    expect(standupLayout?.widgets?.map(widget => widget.slug)).toEqual([
      'three-week-attendance',
      'produced-units-yesterday',
      'sqcdp',
      'todo',
    ]);
    expect(standupLayout?.widgets?.every(widget => typeof widget.posX === 'number' && typeof widget.posY === 'number')).toBeTrue();
  });
});
