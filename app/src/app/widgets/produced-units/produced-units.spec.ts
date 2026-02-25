import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProducedUnits } from './produced-units';
import { PuyService } from './services/puy.service';
import { signal } from '@angular/core';

describe('ProducedUnits', () => {
  let component: ProducedUnits;
  let fixture: ComponentFixture<ProducedUnits>;
  let mockPuyService: jasmine.SpyObj<PuyService>;

  const MOCKED_PRODUCED_UNITS = 123;
  const MOCKED_NODE_ID = 12345;

  beforeEach(async () => {
    mockPuyService = jasmine.createSpyObj('PuyService', ['producedUnits']);

    // Mock HttpResourceRef structure
    mockPuyService.producedUnits.and.returnValue({
      value: signal({ producedUnits: MOCKED_PRODUCED_UNITS }),
      status: signal('success'),
      error: signal(undefined),
      isLoading: signal(false),
      hasValue: signal(true),
      reload: jasmine.createSpy('reload')
    } as any);

    await TestBed.configureTestingModule({
      imports: [ProducedUnits],
      providers: [
        { provide: PuyService, useValue: mockPuyService }
      ]
    })
    .compileComponents();
  });

  it('should create', () => {
    fixture = TestBed.createComponent(ProducedUnits);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });

  it ('should take nodeId as input and fetch and display units produced', () => {
    // Arrange - create component with inputs set
    fixture = TestBed.createComponent(ProducedUnits);
    fixture.componentRef.setInput('nodeId', MOCKED_NODE_ID);
    fixture.componentRef.setInput('day', 'yesterday');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.produced-units-number')?.textContent).toContain(MOCKED_PRODUCED_UNITS.toString());

    // Verify the service was called with a signal containing the correct nodeId
    expect(mockPuyService.producedUnits).toHaveBeenCalled();
    const calledWithSignal = mockPuyService.producedUnits.calls.mostRecent().args[0];
    expect(calledWithSignal()).toBe(MOCKED_NODE_ID);
  });

  [
    { day: 'today', formatted: 'Today' },
    { day: 'last week', formatted: 'Last Week' },
    { day: 'yesterday', formatted: 'Yesterday' }
  ].forEach(({ day, formatted }) => {
    it(`should display day "${day}" formatted as "${formatted}"`, () => {
      // Arrange
      fixture = TestBed.createComponent(ProducedUnits);
      fixture.componentRef.setInput('nodeId', MOCKED_NODE_ID);
      fixture.componentRef.setInput('day', day);

      // Act
      fixture.detectChanges();

      // Assert
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('.widget-title')?.textContent).toContain(formatted);
    });
  });

  it('should display empty string when day input is empty', () => {
    // Arrange
    fixture = TestBed.createComponent(ProducedUnits);
    fixture.componentRef.setInput('nodeId', MOCKED_NODE_ID);
    fixture.componentRef.setInput('day', '');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.widget-title')?.textContent).toContain('Units Produced ');
  });

  it('should display empty string when day input is undefined', () => {
    // Arrange
    fixture = TestBed.createComponent(ProducedUnits);
    fixture.componentRef.setInput('nodeId', MOCKED_NODE_ID);
    fixture.componentRef.setInput('day', undefined);

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.widget-title')?.textContent).toContain('Units Produced ');
  });

  it('should handle no response from service gracefully', () => {
    // Arrange - mock service to return undefined
    mockPuyService.producedUnits.and.returnValue({
      value: signal(undefined),
      status: signal('success'),
      error: signal(undefined),
      isLoading: signal(false),
      hasValue: signal(false),
      reload: jasmine.createSpy('reload')
    } as any);

    fixture = TestBed.createComponent(ProducedUnits);
    fixture.componentRef.setInput('nodeId', MOCKED_NODE_ID);
    fixture.componentRef.setInput('day', 'yesterday');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.produced-units-number')?.textContent).toContain('-');
  });

  it('should handle failed service call gracefully', () => {
    // Arrange - mock service to return error
    mockPuyService.producedUnits.and.returnValue({
      value: signal(undefined),
      status: signal('error'),
      error: signal(new Error('Failed to fetch')),
      isLoading: signal(false),
      hasValue: signal(false),
      reload: jasmine.createSpy('reload')
    } as any);

    fixture = TestBed.createComponent(ProducedUnits);
    fixture.componentRef.setInput('nodeId', MOCKED_NODE_ID);
    fixture.componentRef.setInput('day', 'yesterday');

    // Act
    fixture.detectChanges();

    // Assert
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.produced-units-number')?.textContent).toContain('-');
  });
});
