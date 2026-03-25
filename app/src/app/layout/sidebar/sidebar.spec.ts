import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideRouter } from '@angular/router';

import { LayoutActionsService } from '../../services/layout-actions.service';
import { WidgetDeleteService } from '../../services/widget-delete.service';
import { Sidebar } from './sidebar';

describe('SidebarComponent', () => {
  let component: Sidebar;
  let fixture: ComponentFixture<Sidebar>;
  let actions: LayoutActionsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sidebar],          
      providers: [provideRouter([])], 
      schemas: [NO_ERRORS_SCHEMA], 
    }).compileComponents();

    fixture = TestBed.createComponent(Sidebar);
    component = fixture.componentInstance;
    actions = TestBed.inject(LayoutActionsService);
    fixture.detectChanges(); 
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize the add widget menu item', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    expect(component.items.length).toBe(1);
    expect(component.items[0].label).toBe('Add Widget');
    expect(compiled.querySelectorAll('a.menu-item').length).toBeGreaterThan(0);
  });


  it('should toggle collapsed state when toggle button is clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const button = compiled.querySelector('.toggle-btn') as HTMLButtonElement;

    expect(component.isCollapsed).toBeTrue();

    button.click();
    fixture.detectChanges();

    expect(component.isCollapsed).toBeFalse();
  });

  it('should apply collapsed class to sidebar when collapsed', () => {
    component.isCollapsed = true;
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const sidebarEl = compiled.querySelector('.sidebar') as HTMLElement;

    expect(sidebarEl.classList).toContain('collapsed');
  });

  it('should change toggle icon when collapsed', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    component.isCollapsed = false;
    fixture.detectChanges();
    let icon = compiled.querySelector('.toggle-btn img') as HTMLImageElement;
    expect(icon.src).toContain('/icons/CLoseingarrows.png');

    component.isCollapsed = true;
    fixture.detectChanges();
    icon = compiled.querySelector('.toggle-btn img') as HTMLImageElement;
    expect(icon.src).toContain('/icons/Openarrows.png');
  });

  it('should request widget delete when delete menu item is clicked', () => {
    const widgetDeleteService = TestBed.inject(WidgetDeleteService);
    spyOn(widgetDeleteService, 'requestDelete');

    const compiled = fixture.nativeElement as HTMLElement;
    const deleteItem = compiled.querySelector('#widget-trash') as HTMLElement;
    expect(deleteItem).toBeTruthy();

    deleteItem.click();
    fixture.detectChanges();

    expect(widgetDeleteService.requestDelete).toHaveBeenCalled();
  });

  it('should emit loadLayout when Load is clicked', () => {
    spyOn(component.loadLayout, 'emit');

    const compiled = fixture.nativeElement as HTMLElement;
    const loadItem = Array.from(compiled.querySelectorAll('a.menu-item')).find(item =>
      item.textContent?.includes('Load')
    ) as HTMLElement | undefined;

    expect(loadItem).toBeTruthy();

    loadItem!.click();
    fixture.detectChanges();

    expect(component.loadLayout.emit).toHaveBeenCalledTimes(1);
  });

  it('should emit saveLayout when Save is clicked', () => {
    spyOn(component.saveLayout, 'emit');

    const compiled = fixture.nativeElement as HTMLElement;
    const saveItem = Array.from(compiled.querySelectorAll('a.menu-item')).find(item =>
      item.textContent?.includes('Save')
    ) as HTMLElement | undefined;

    expect(saveItem).toBeTruthy();
    saveItem!.click();
    fixture.detectChanges();

    expect(component.saveLayout.emit).toHaveBeenCalledTimes(1);
  });

  it('should update collapsed state in the layout actions service when toggled', () => {
    spyOn(actions, 'setCollapsed');

    component.toggleSidebar();

    expect(actions.setCollapsed).toHaveBeenCalledWith(false);
  });
});
