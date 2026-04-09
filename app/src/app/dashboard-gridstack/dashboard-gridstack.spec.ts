import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { DashboardComponent } from './dashboard-gridstack';

describe('DashboardGridstack', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({}) },
            paramMap: of(convertToParamMap({})),
          },
        },
      ],
    })
      .compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show warning popup when clear layout button is clicked', () => {
    const clearButton = fixture.nativeElement.querySelector('.btn-clear') as HTMLElement;
    expect(clearButton).toBeTruthy();

    clearButton.click();
    fixture.detectChanges();

    expect(component.warningPopupVisible).toBeTrue();
    expect(component.warningPopupMessage).toContain('clear all saved layouts');
    expect(component.warningPopupConfirmLabel).toBe('Clear');

    const popupBackdrop = fixture.nativeElement.querySelector('.warning-popup-backdrop');
    expect(popupBackdrop).toBeTruthy();
  });
});
