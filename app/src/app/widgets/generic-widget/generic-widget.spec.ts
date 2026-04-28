import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProducedUnits } from './generic-widget';

describe('ProducedUnits', () => {
  let component: ProducedUnits;
  let fixture: ComponentFixture<ProducedUnits>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProducedUnits]
    }).compileComponents();

    fixture = TestBed.createComponent(ProducedUnits);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should format the day input in the widget title', () => {
    fixture.componentRef.setInput('day', 'yesterday');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.widget-title')?.textContent).toContain('Produced Units (Yesterday)');
  });

  it('should display Today label when day input is empty', () => {
    fixture.componentRef.setInput('day', '');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.metric-label')?.textContent).toContain('Today');
  });
});
