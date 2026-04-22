import { Component, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { SqcdpOverviewComponent } from './sqcdp-overview';

// Stub child components to avoid importing their full dependency trees
@Component({ selector: 'app-greenCross', template: '', standalone: true })
class StubGreenCross {
  @Input() type = '';
  @Input() commentToggle = true;
  @Input() boardId = '';
  @Input() widgetId = '';
}

@Component({ selector: 'app-calendar', template: '', standalone: true })
class StubCalendar {
  @Input() type = '';
  @Input() commentToggle = true;
  @Input() boardId = '';
  @Input() widgetId = '';
  @Input() nodeId = 0;
  @Input() thresholdBad = 0;
  @Input() thresholdGood = 0;
  @Input() colorOverrideEnabled = false;
  @Input() colorGood = '';
  @Input() colorOk = '';
  @Input() colorBad = '';
}

describe('SqcdpOverviewComponent', () => {
  let component: SqcdpOverviewComponent;
  let fixture: ComponentFixture<SqcdpOverviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SqcdpOverviewComponent],
    })
    .overrideComponent(SqcdpOverviewComponent, {
      set: { imports: [StubGreenCross, StubCalendar] },
    })
    .compileComponents();

    fixture = TestBed.createComponent(SqcdpOverviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('default inputs', () => {
    it('widgetId defaults to "sqcdp"', () => {
      expect(component.widgetId).toBe('sqcdp');
    });

    it('boardId defaults to "default"', () => {
      expect(component.boardId).toBe('default');
    });

    it('thresholdBad defaults to 80', () => {
      expect(component.thresholdBad).toBe(80);
    });

    it('thresholdGood defaults to 100', () => {
      expect(component.thresholdGood).toBe(100);
    });

    it('colorGood defaults to "#82C341"', () => {
      expect(component.colorGood).toBe('#82C341');
    });

    it('colorOk defaults to "#FFEE00"', () => {
      expect(component.colorOk).toBe('#FFEE00');
    });

    it('colorBad defaults to "#EF5350"', () => {
      expect(component.colorBad).toBe('#EF5350');
    });

    it('commentToggle defaults to true', () => {
      expect(component.commentToggle).toBeTrue();
    });
  });

  describe('template structure', () => {
    it('renders exactly 5 sections', () => {
      const sections = fixture.nativeElement.querySelectorAll('.sqcdp-section');
      expect(sections.length).toBe(5);
    });
  });

  describe('green-cross child (Safety section)', () => {
    let greenCross: StubGreenCross;

    beforeEach(() => {
      greenCross = fixture.debugElement.query(By.directive(StubGreenCross)).componentInstance;
    });

    it('receives type "Safety"', () => {
      expect(greenCross.type).toBe('Safety');
    });

    it('receives widgetId as widgetId + "-safety"', () => {
      expect(greenCross.widgetId).toBe('sqcdp-safety');
    });

    it('receives boardId', () => {
      expect(greenCross.boardId).toBe('default');
    });

    it('receives commentToggle', () => {
      expect(greenCross.commentToggle).toBeTrue();
    });

    it('widgetId suffix updates when widgetId input changes', () => {
      component.widgetId = 'board-42';
      fixture.detectChanges();
      expect(greenCross.widgetId).toBe('board-42-safety');
    });
  });

  describe('calendar children', () => {
    let calendars: StubCalendar[];

    beforeEach(() => {
      calendars = fixture.debugElement
        .queryAll(By.directive(StubCalendar))
        .map(de => de.componentInstance);
    });

    it('renders exactly 4 calendar children', () => {
      expect(calendars.length).toBe(4);
    });

    it('first calendar type is "Quality"', () => {
      expect(calendars[0].type).toBe('Quality');
    });

    it('second calendar type is "Cost"', () => {
      expect(calendars[1].type).toBe('Cost');
    });

    it('third calendar type is "Delivery"', () => {
      expect(calendars[2].type).toBe('Delivery');
    });

    it('fourth calendar type is "People"', () => {
      expect(calendars[3].type).toBe('People');
    });

    it('Quality calendar widgetId is widgetId + "-quality"', () => {
      expect(calendars[0].widgetId).toBe('sqcdp-quality');
    });

    it('Cost calendar widgetId is widgetId + "-cost"', () => {
      expect(calendars[1].widgetId).toBe('sqcdp-cost');
    });

    it('Delivery calendar widgetId is widgetId + "-delivery"', () => {
      expect(calendars[2].widgetId).toBe('sqcdp-delivery');
    });

    it('People calendar widgetId is widgetId + "-people"', () => {
      expect(calendars[3].widgetId).toBe('sqcdp-people');
    });

    it('Quality and Delivery receive nodeId; Cost and People do not', () => {
      component.nodeId = 7;
      fixture.detectChanges();
      expect(calendars[0].nodeId).toBe(7);   // Quality
      expect(calendars[1].nodeId).toBe(0);   // Cost — not bound, stays at stub default
      expect(calendars[2].nodeId).toBe(7);   // Delivery
      expect(calendars[3].nodeId).toBe(0);   // People — not bound
    });

    it('forwards thresholdBad to all calendars', () => {
      component.thresholdBad = 75;
      fixture.detectChanges();
      calendars.forEach(c => expect(c.thresholdBad).toBe(75));
    });

    it('forwards thresholdGood to all calendars', () => {
      component.thresholdGood = 95;
      fixture.detectChanges();
      calendars.forEach(c => expect(c.thresholdGood).toBe(95));
    });

    it('forwards colorOverrideEnabled to all calendars', () => {
      component.colorOverrideEnabled = true;
      fixture.detectChanges();
      calendars.forEach(c => expect(c.colorOverrideEnabled).toBeTrue());
    });

    it('forwards colorGood to all calendars', () => {
      component.colorGood = '#ff0000';
      fixture.detectChanges();
      calendars.forEach(c => expect(c.colorGood).toBe('#ff0000'));
    });

    it('forwards colorOk to all calendars', () => {
      component.colorOk = '#ffff00';
      fixture.detectChanges();
      calendars.forEach(c => expect(c.colorOk).toBe('#ffff00'));
    });

    it('forwards colorBad to all calendars', () => {
      component.colorBad = '#0000ff';
      fixture.detectChanges();
      calendars.forEach(c => expect(c.colorBad).toBe('#0000ff'));
    });

    it('forwards boardId to all calendars', () => {
      component.boardId = 'custom-board';
      fixture.detectChanges();
      calendars.forEach(c => expect(c.boardId).toBe('custom-board'));
    });
  });

  describe('commentToggle forwarding', () => {
    it('forwards commentToggle=false to all 5 children', () => {
      component.commentToggle = false;
      fixture.detectChanges();

      const greenCross = fixture.debugElement.query(By.directive(StubGreenCross)).componentInstance;
      const calendars = fixture.debugElement
        .queryAll(By.directive(StubCalendar))
        .map(de => de.componentInstance);

      expect(greenCross.commentToggle).toBeFalse();
      calendars.forEach(c => expect(c.commentToggle).toBeFalse());
    });
  });
});
