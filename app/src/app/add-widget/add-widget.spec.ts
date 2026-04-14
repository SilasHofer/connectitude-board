import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideRouter } from '@angular/router';

import { AddWidgetComponent } from './add-widget';
import { PendingWidgetService } from '../services/pending-widget.service';

describe('AddWidgetComponent', () => {
  let component: AddWidgetComponent;
  let fixture: ComponentFixture<AddWidgetComponent>;
  let router: Router;
  let pendingWidgetService: PendingWidgetService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddWidgetComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    router = TestBed.inject(Router);
    pendingWidgetService = TestBed.inject(PendingWidgetService);
    fixture = TestBed.createComponent(AddWidgetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize showcase widgets, tags, and grouped categories on init', () => {
    expect(component.showcaseWidgets.length).toBe(component.widgets.length);
    expect(component.allTags).toContain('production');
    expect(component.allTags).toContain('people');
    expect(component.categoriesArray).toContain('Live Production Data');
    expect(component.categoriesArray).toContain('SQCDP');
    expect(component.categoriesArray).toContain('Other');
    expect(component.groupedWidgets.get('SQCDP')?.length).toBeGreaterThan(0);
  });

  it('should group widgets by category', () => {
    component.showcaseWidgets = component.widgets.filter(widget => widget.category === 'Other');
    component.groupWidgetsByCategory();

    expect(component.categoriesArray).toEqual(['Other']);
    expect(component.groupedWidgets.get('Other')?.every(widget => widget.category === 'Other')).toBeTrue();
  });

  it('should filter widgets by selected tags and regroup them', () => {
    component.selectedTags = ['production'];

    component.applyFilters();

    expect(component.showcaseWidgets.length).toBeGreaterThan(0);
    expect(component.showcaseWidgets.every(widget => widget.tags?.includes('production'))).toBeTrue();
    expect(component.categoriesArray).toEqual(['Live Production Data']);
  });

  it('should return matching tag suggestions', () => {
    component.filterTags({
      originalEvent: new Event('input'),
      query: 'pe',
    });

    expect(component.filteredTags).toContain('people');
    expect(component.filteredTags).not.toContain('production');
  });

  it('should have a standup layout template with preselected widgets and positions', () => {
    const standupTemplate = component.templates.find(t => t.name === 'Standup Layout');

    expect(standupTemplate).toBeDefined();
    expect(standupTemplate?.widgets?.length).toBe(4);
    expect(standupTemplate?.widgets?.map(w => w.slug).sort()).toEqual([
      'produced-units',
      'sqcdp',
      'three-week-attendance',
      'todo'
    ]);
    expect(standupTemplate?.widgets?.every(w => typeof w.posX === 'number' && typeof w.posY === 'number')).toBeTrue();
  });

  it('should have a production overview template with preselected widgets and positions', () => {
    const productionTemplate = component.templates.find(t => t.name === 'Production Overview');

    expect(productionTemplate).toBeDefined();
    expect(productionTemplate?.widgets?.length).toBe(4);
    expect(productionTemplate?.widgets?.map(w => w.slug).sort()).toEqual([
      'calendar-cost',
      'calendar-delivery',
      'calendar-quality',
      'produced-units'
    ]);
    expect(productionTemplate?.widgets?.every(w => typeof w.posX === 'number' && typeof w.posY === 'number')).toBeTrue();
  });

  it('should have a team tasks template with preselected widgets and positions', () => {
    const teamTasksTemplate = component.templates.find(t => t.name === 'Team Tasks');

    expect(teamTasksTemplate).toBeDefined();
    expect(teamTasksTemplate?.widgets?.length).toBe(3);
    expect(teamTasksTemplate?.widgets?.map(w => w.slug).sort()).toEqual([
      'five-s-custom-tasks',
      'todo',
      'three-week-attendance'
    ]);
    expect(teamTasksTemplate?.widgets?.every(w => typeof w.posX === 'number' && typeof w.posY === 'number')).toBeTrue();
  });

  it('should enqueue team tasks widgets and navigate to the dashboard when the template is chosen', () => {
    const teamTasksTemplate = component.templates.find(t => t.name === 'Team Tasks');
    expect(teamTasksTemplate).toBeDefined();

    const enqueueSpy = spyOn(pendingWidgetService, 'enqueue').and.callThrough();
    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    component.selectTemplate(teamTasksTemplate!);

    expect(component.selectedTemplate).toBe('Team Tasks');
    expect(enqueueSpy).toHaveBeenCalledTimes(3);
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'todo',
      posX: 0,
      posY: 0,
      defaultW: 10,
      defaultH: 4,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'three-week-attendance',
      posX: 0,
      posY: 4,
      defaultW: 11,
      defaultH: 7,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'five-s-custom-tasks',
      posX: 11,
      posY: 4,
      defaultW: 9,
      defaultH: 7,
    }));
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  it('should enqueue production overview widgets and navigate to the dashboard when the template is chosen', () => {
    const productionTemplate = component.templates.find(t => t.name === 'Production Overview');
    expect(productionTemplate).toBeDefined();

    const enqueueSpy = spyOn(pendingWidgetService, 'enqueue').and.callThrough();
    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    component.selectTemplate(productionTemplate!);

    expect(component.selectedTemplate).toBe('Production Overview');
    expect(enqueueSpy).toHaveBeenCalledTimes(4);
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'produced-units',
      posX: 0,
      posY: 0,
      defaultW: 4,
      defaultH: 5,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'calendar-quality',
      posX: 4,
      posY: 0,
      defaultW: 4,
      defaultH: 10,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'calendar-cost',
      posX: 8,
      posY: 0,
      defaultW: 4,
      defaultH: 10,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'calendar-delivery',
      posX: 12,
      posY: 0,
      defaultW: 4,
      defaultH: 10,
    }));
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  it('should enqueue standup widgets and navigate to the dashboard when the standup template is chosen', () => {
    const standupTemplate = component.templates.find(t => t.name === 'Standup Layout');
    expect(standupTemplate).toBeDefined();

    const enqueueSpy = spyOn(pendingWidgetService, 'enqueue').and.callThrough();
    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    component.selectTemplate(standupTemplate!);

    expect(component.selectedTemplate).toBe('Standup Layout');
    expect(enqueueSpy).toHaveBeenCalledTimes(4);
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'three-week-attendance',
      posX: 0,
      posY: 0,
      defaultW: 13,
      defaultH: 8,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'produced-units',
      posX: 13,
      posY: 0,
      defaultW: 4,
      defaultH: 5,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'sqcdp',
      posX: 13,
      posY: 5,
      defaultW: 4,
      defaultH: 8,
    }));
    expect(enqueueSpy).toHaveBeenCalledWith(jasmine.objectContaining({
      componentType: 'todo',
      posX: 0,
      posY: 8,
      defaultW: 10,
      defaultH: 5,
    }));
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  it('should reapply filters when tags change', () => {
    component.selectedTags = ['SQCDP'];
    spyOn(component, 'applyFilters').and.callThrough();

    component.onTagsChange();

    expect(component.applyFilters).toHaveBeenCalledTimes(1);
    expect(component.showcaseWidgets.every(widget => widget.tags?.includes('SQCDP'))).toBeTrue();
  });
});
