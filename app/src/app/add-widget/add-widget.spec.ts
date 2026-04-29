import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideRouter } from '@angular/router';

import { AddWidgetComponent } from './add-widget';
describe('AddWidgetComponent', () => {
  let component: AddWidgetComponent;
  let fixture: ComponentFixture<AddWidgetComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddWidgetComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    router = TestBed.inject(Router);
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
    expect(standupTemplate?.imageUrl).toBe('/widgets/standup layout.png');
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
    expect(productionTemplate?.imageUrl).toBe('/widgets/production overview.png');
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
    expect(teamTasksTemplate?.imageUrl).toBe('/widgets/team tasks.png');
    expect(teamTasksTemplate?.widgets?.length).toBe(3);
    expect(teamTasksTemplate?.widgets?.map(w => w.slug).sort()).toEqual([
      'five-s-custom-tasks',
      'todo',
      'three-week-attendance'
    ]);
    expect(teamTasksTemplate?.widgets?.every(w => typeof w.posX === 'number' && typeof w.posY === 'number')).toBeTrue();
  });

  it('should navigate to the template configuration when a template is chosen', () => {
    const teamTasksTemplate = component.templates.find(t => t.name === 'Team Tasks');
    expect(teamTasksTemplate).toBeDefined();

    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    component.selectTemplate(teamTasksTemplate!);

    expect(navigateSpy).toHaveBeenCalledWith(['/template', 'Team Tasks', 'configure']);
  });

  it('should navigate to the production overview configuration when the template is chosen', () => {
    const productionTemplate = component.templates.find(t => t.name === 'Production Overview');
    expect(productionTemplate).toBeDefined();

    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    component.selectTemplate(productionTemplate!);

    expect(navigateSpy).toHaveBeenCalledWith(['/template', 'Production Overview', 'configure']);
  });

  it('should navigate to the standup configuration when the template is chosen', () => {
    const standupTemplate = component.templates.find(t => t.name === 'Standup Layout');
    expect(standupTemplate).toBeDefined();

    const navigateSpy = spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    component.selectTemplate(standupTemplate!);

    expect(navigateSpy).toHaveBeenCalledWith(['/template', 'Standup Layout', 'configure']);
  });

  it('should reapply filters when tags change', () => {
    component.selectedTags = ['SQCDP'];
    spyOn(component, 'applyFilters').and.callThrough();

    component.onTagsChange();

    expect(component.applyFilters).toHaveBeenCalledTimes(1);
    expect(component.showcaseWidgets.every(widget => widget.tags?.includes('SQCDP'))).toBeTrue();
  });
});
