import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AddWidgetComponent } from './add-widget';

describe('AddWidgetComponent', () => {
  let component: AddWidgetComponent;
  let fixture: ComponentFixture<AddWidgetComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddWidgetComponent],
      providers: [provideRouter([])],
    }).compileComponents();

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

  it('should reapply filters when tags change', () => {
    component.selectedTags = ['SQCDP'];
    spyOn(component, 'applyFilters').and.callThrough();

    component.onTagsChange();

    expect(component.applyFilters).toHaveBeenCalledTimes(1);
    expect(component.showcaseWidgets.every(widget => widget.tags?.includes('SQCDP'))).toBeTrue();
  });
});
