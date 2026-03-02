import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProducedUnits } from './generic-widget';

describe('ProducedUnits', () => {
  let component: ProducedUnits;
  let fixture: ComponentFixture<ProducedUnits>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProducedUnits]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProducedUnits);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it ('should take producedUnits (signal) as input and display it', () => {
    // Arrange
    fixture.componentRef.setInput('producedUnits', 283);

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.produced-units-number')?.textContent).toContain('283');
  });

  it ('should handle invalid producedUnits as input gracefully', () => {
    // Arrange
    fixture.componentRef.setInput('producedUnits', 'hi' as any); // invalid input, should be number or '-'

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.produced-units-number')?.textContent).toContain('hi');
  });

  it ('should take day as input and display it formatted', () => {
    // Arrange
    fixture.componentRef.setInput('day', 'yesterday');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('p')?.textContent).toContain('Produced Units Yesterday');
  });

  it('should handle empty day input gracefully', () => {
    // Arrange
    fixture.componentRef.setInput('day', '');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('p')?.textContent).toContain('Produced Units ');
  });

  it('should handle day formatting correctly', () => {
    // Arrange
    fixture.componentRef.setInput('day', 'monday');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('p')?.textContent).toContain('Produced Units Monday');
  });

  it('should handle day formatting correctly for more than 1 word', () => {
    // Arrange
    fixture.componentRef.setInput('day', 'last month');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('p')?.textContent).toContain('Produced Units Last Month');
  });
});
