import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AddWidgetComponent } from './add_widget';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DataViewModule } from 'primeng/dataview';
import { By } from '@angular/platform-browser';

describe('AddWidgetComponent', () => {
  let component: AddWidgetComponent;
  let fixture: ComponentFixture<AddWidgetComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AddWidgetComponent ],
      imports: [ DialogModule, ButtonModule, DataViewModule ]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AddWidgetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should open dialog when showDialog() is called', () => {
    component.showDialog();
    fixture.detectChanges();
    expect(component.visible).toBeTrue();
  });

  it('should set awaitingPlacement when selecting a widget', () => {
    const widget = component.widgets[0];
    component.selectWidget(widget);
    expect(component.awaitingPlacement).toEqual(widget);
    expect(component.visible).toBeFalse();
  });

  it('should place widget on screen click', () => {
    const widget = component.widgets[1];
    component.selectWidget(widget);

    // Simulate click at x=100, y=200
    const event = { clientX: 100, clientY: 200 } as MouseEvent;
    component.onScreenClick(event);

    expect(component.awaitingPlacement).toBeNull();
    expect(component.placedWidgets.length).toBe(1);
    expect(component.placedWidgets[0].id).toBe(widget.id);
    expect(component.placedWidgets[0].x).toBe(100);
    expect(component.placedWidgets[0].y).toBe(200);
  });
});
