import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideRouter } from '@angular/router';

import { Sidebar } from './sidebar';

describe('SidebarComponent', () => {
  let component: Sidebar;
  let fixture: ComponentFixture<Sidebar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Sidebar],          
      providers: [provideRouter([])], 
      schemas: [NO_ERRORS_SCHEMA], 
    }).compileComponents();

    fixture = TestBed.createComponent(Sidebar);
    component = fixture.componentInstance;
    fixture.detectChanges(); 
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize menu items on ngOnInit and render anchor links', () => {
    const compiled = fixture.nativeElement as HTMLElement;

    expect(component.items.length).toBe(3);
    expect(component.items[0].label).toBe('Edit');
    expect(component.items[1].label).toBe('Layout');
    expect(component.items[2].label).toBe('Grid');

    const anchors = compiled.querySelectorAll('a.menu-item');

    expect(anchors.length).toBe(4);

    anchors.forEach(anchor => {
      expect(anchor instanceof HTMLAnchorElement).toBeTrue();
    });
  });


  it('should toggle collapsed state when toggle button is clicked', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const button = compiled.querySelector('.toggle-btn') as HTMLButtonElement;

    expect(component.isCollapsed).toBeFalse();

    button.click();
    fixture.detectChanges();

    expect(component.isCollapsed).toBeTrue();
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
    let icon = compiled.querySelector('.toggle-icon') as HTMLImageElement;
    expect(icon.src).toContain('/icons/CLoseingarrows.png');

    component.isCollapsed = true;
    fixture.detectChanges();
    icon = compiled.querySelector('.toggle-icon') as HTMLImageElement;
    expect(icon.src).toContain('/icons/Openarrows.png');
  });
});
