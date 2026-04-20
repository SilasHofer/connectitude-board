import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { ProducedUnits } from './generic-widget';
import { KpiDataFacadeService } from '../../services/kpi-data-facade.service';

describe('ProducedUnits', () => {
  let component: ProducedUnits;
  let fixture: ComponentFixture<ProducedUnits>;
  let currentSig: ReturnType<typeof signal<number | null>>;
  let previousSig: ReturnType<typeof signal<number | null>>;
  let trendSig: ReturnType<typeof signal<'up' | 'down' | 'neutral'>>;

  beforeEach(async () => {
    currentSig = signal<number | null>(null);
    previousSig = signal<number | null>(null);
    trendSig = signal<'up' | 'down' | 'neutral'>('neutral');

    const kpiMock = {
      getKpiData: jasmine.createSpy('getKpiData').and.returnValue({
        current: currentSig,
        previous: previousSig,
        trend: trendSig,
      }),
    };

    await TestBed.configureTestingModule({
      imports: [ProducedUnits],
      providers: [{ provide: KpiDataFacadeService, useValue: kpiMock }],
    }).compileComponents();

    fixture = TestBed.createComponent(ProducedUnits);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('dayFormatted', () => {
    it('returns empty string when day is empty', () => {
      fixture.componentRef.setInput('day', '');
      expect(component.dayFormatted()).toBe('');
    });

    it('capitalizes a single-word day', () => {
      fixture.componentRef.setInput('day', 'yesterday');
      expect(component.dayFormatted()).toBe('Yesterday');
    });

    it('capitalizes each word in a multi-word day', () => {
      fixture.componentRef.setInput('day', 'last month');
      expect(component.dayFormatted()).toBe('Last Month');
    });

    it('preserves words that are already upper-cased', () => {
      fixture.componentRef.setInput('day', 'MONDAY');
      expect(component.dayFormatted()).toBe('MONDAY');
    });

    it('handles the default input "yesterday"', () => {
      // default input value
      expect(component.dayFormatted()).toBe('Yesterday');
    });
  });

  describe('progressPercent', () => {
    it('returns 0 when current is null (no data yet)', () => {
      currentSig.set(null);
      expect(component.progressPercent()).toBe(0);
    });

    it('returns 0 when current is 0', () => {
      currentSig.set(0);
      fixture.componentRef.setInput('target', 1000);
      expect(component.progressPercent()).toBe(0);
    });

    it('returns 50 for half of target', () => {
      currentSig.set(500);
      fixture.componentRef.setInput('target', 1000);
      expect(component.progressPercent()).toBe(50);
    });

    it('returns 100 at exactly target (boundary)', () => {
      currentSig.set(1000);
      fixture.componentRef.setInput('target', 1000);
      expect(component.progressPercent()).toBe(100);
    });

    it('caps at 100 when 1 over target (lower overshoot boundary)', () => {
      currentSig.set(1001);
      fixture.componentRef.setInput('target', 1000);
      expect(component.progressPercent()).toBe(100);
    });

    it('caps at 100 for a large overshoot', () => {
      currentSig.set(5000);
      fixture.componentRef.setInput('target', 1000);
      expect(component.progressPercent()).toBe(100);
    });

    it('returns 0 when target is 0 (division guard)', () => {
      currentSig.set(500);
      fixture.componentRef.setInput('target', 0);
      expect(component.progressPercent()).toBe(0);
    });

    it('returns 0 when target is negative', () => {
      currentSig.set(500);
      fixture.componentRef.setInput('target', -1);
      expect(component.progressPercent()).toBe(0);
    });

    it('rounds fractional percentages to the nearest integer', () => {
      currentSig.set(1);
      fixture.componentRef.setInput('target', 3);
      // 1/3 * 100 = 33.33... → 33
      expect(component.progressPercent()).toBe(33);
    });
  });

  describe('displayPercent', () => {
    it('returns 0 when current is null', () => {
      currentSig.set(null);
      expect(component.displayPercent()).toBe(0);
    });

    it('returns 100 at exactly target', () => {
      currentSig.set(1000);
      fixture.componentRef.setInput('target', 1000);
      expect(component.displayPercent()).toBe(100);
    });

    it('exceeds 100 when over target — not capped unlike progressPercent', () => {
      currentSig.set(1500);
      fixture.componentRef.setInput('target', 1000);
      expect(component.displayPercent()).toBe(150);
    });

    it('returns 0 when target is 0', () => {
      currentSig.set(500);
      fixture.componentRef.setInput('target', 0);
      expect(component.displayPercent()).toBe(0);
    });
  });

  describe('view', () => {
    it('hasKpi is false when current is null', () => {
      currentSig.set(null);
      expect(component.view().hasKpi).toBeFalse();
    });

    it('hasKpi is true when current is 0 (zero is valid data, not null)', () => {
      currentSig.set(0);
      expect(component.view().hasKpi).toBeTrue();
    });

    it('hasKpi is true for a positive value', () => {
      currentSig.set(500);
      expect(component.view().hasKpi).toBeTrue();
    });

    it('trendIcon is up-trend icon when trend is up', () => {
      trendSig.set('up');
      expect(component.view().trendIcon).toBe('/icons/up-trend-icon.png');
    });

    it('trendAlt is "up trend" when trend is up', () => {
      trendSig.set('up');
      expect(component.view().trendAlt).toBe('up trend');
    });

    it('trendIcon is down-trend icon when trend is down', () => {
      trendSig.set('down');
      expect(component.view().trendIcon).toBe('/icons/down-trend-icon.png');
    });

    it('trendAlt is "down trend" when trend is down', () => {
      trendSig.set('down');
      expect(component.view().trendAlt).toBe('down trend');
    });

    it('trendIcon is same-trend icon when trend is neutral', () => {
      trendSig.set('neutral');
      expect(component.view().trendIcon).toBe('/icons/same-trend-icon.png');
    });

    it('trendAlt is "neutral trend" when trend is neutral', () => {
      trendSig.set('neutral');
      expect(component.view().trendAlt).toBe('neutral trend');
    });

    it('forwards produced and previousProduced from kpiData signals', () => {
      currentSig.set(300);
      previousSig.set(250);
      const view = component.view();
      expect(view.produced).toBe(300);
      expect(view.previousProduced).toBe(250);
    });

    it('view.percent matches progressPercent (capped)', () => {
      currentSig.set(2000);
      fixture.componentRef.setInput('target', 1000);
      expect(component.view().percent).toBe(100);
    });

    it('view.displayPercent matches displayPercent (not capped)', () => {
      currentSig.set(2000);
      fixture.componentRef.setInput('target', 1000);
      expect(component.view().displayPercent).toBe(200);
    });
  });
});
