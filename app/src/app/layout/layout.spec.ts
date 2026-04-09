import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { LayoutActionsService } from '../services/layout-actions.service';
import { LayoutComponent } from './layout';
import { Sidebar } from './sidebar/sidebar';

describe('LayoutComponent', () => {
  let component: LayoutComponent;
  let fixture: ReturnType<typeof TestBed.createComponent<LayoutComponent>>;
  let actions: LayoutActionsService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LayoutComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutComponent);
    component = fixture.componentInstance;
    actions = TestBed.inject(LayoutActionsService);
    fixture.detectChanges();
  });

  it('should render the sidebar', () => {
    const sidebar = fixture.debugElement.query(By.directive(Sidebar));

    expect(sidebar).toBeTruthy();
  });

  it('should call triggerSave when sidebar emits saveLayout', () => {
    spyOn(actions, 'triggerSave');

    const sidebar = fixture.debugElement.query(By.directive(Sidebar));
    sidebar.triggerEventHandler('saveLayout', undefined);

    expect(actions.triggerSave).toHaveBeenCalledTimes(1);
  });

  it('should call triggerLoad when sidebar emits loadLayout', () => {
    spyOn(actions, 'triggerLoad');

    const sidebar = fixture.debugElement.query(By.directive(Sidebar));
    sidebar.triggerEventHandler('loadLayout', undefined);

    expect(actions.triggerLoad).toHaveBeenCalledTimes(1);
  });
});
