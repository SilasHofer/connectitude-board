import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Navbar } from './navbar';

describe('Navbar', () => {
  let component: Navbar;
  let fixture: ComponentFixture<Navbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('Should render a navbar element and contain h2 message', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('navbar')).toBeTruthy();

    expect(compiled.querySelector('h2')?.textContent).toContain('Connectitude Boards')
  });
});