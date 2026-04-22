import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { SimpleChange } from '@angular/core';
import { of, throwError } from 'rxjs';
import { Router } from '@angular/router';

import { LayoutPreviewComponent } from './layout-preview';
import { ApiService, LayoutDto } from '../../services/api.service';
import { LayoutRendererService } from '../../services/layout-renderer.service';

function makeLayout(overrides: Partial<LayoutDto> & { name: string }): LayoutDto {
  return {
    id: 1,
    widgets: [],
    ...overrides,
  };
}

type PreviewShape = {
  id: string;
  dbId: number | null;
  name?: string;
  widgetCount: number;
  imageUrl: string | null;
  loading: boolean;
  error: boolean;
};

function makePreview(overrides: Partial<PreviewShape> & { id: string }): PreviewShape {
  return {
    dbId: null,
    name: undefined,
    widgetCount: 0,
    imageUrl: null,
    loading: false,
    error: false,
    ...overrides,
  };
}

describe('LayoutPreviewComponent', () => {
  let component: LayoutPreviewComponent;
  let fixture: ComponentFixture<LayoutPreviewComponent>;
  let apiMock: jasmine.SpyObj<ApiService>;
  let routerMock: { navigate: jasmine.Spy };

  beforeEach(async () => {
    apiMock = jasmine.createSpyObj('ApiService', ['getLayouts', 'getLayout']);
    apiMock.getLayouts.and.returnValue(of([]));
    apiMock.getLayout.and.returnValue(of(makeLayout({ name: '1', widgets: [] })));

    routerMock = { navigate: jasmine.createSpy('navigate') };

    spyOn(localStorage, 'getItem').and.returnValue(null);
    spyOn(localStorage, 'setItem');

    await TestBed.configureTestingModule({
      imports: [LayoutPreviewComponent],
      providers: [
        { provide: ApiService, useValue: apiMock },
        { provide: Router, useValue: routerMock },
        // LayoutRendererService is providedIn: root and only used during preview
        // generation (which is spied out) so we don't need to mock it.
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LayoutPreviewComponent);
    component = fixture.componentInstance;
    // Prevent DOM-heavy preview generation from running in unit tests
    spyOn(component as any, 'generateAllPreviews').and.returnValue(Promise.resolve());
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ─── sortLayoutIds ───────────────────────────────────────────────────────────

  describe('sortLayoutIds (private)', () => {
    let sort: (a: string, b: string) => number;

    beforeEach(() => {
      sort = (component as any).sortLayoutIds;
    });

    it('sorts numeric strings by value, not lexical order ("2" before "10")', () => {
      expect(sort('2', '10')).toBeLessThan(0);
    });

    it('treats equal numeric strings as equal', () => {
      expect(sort('5', '5')).toBe(0);
    });

    it('places numeric IDs before non-numeric IDs', () => {
      expect(sort('1', 'abc')).toBeLessThan(0);
      expect(sort('abc', '1')).toBeGreaterThan(0);
    });

    it('falls back to localeCompare when both are non-numeric', () => {
      expect(sort('abc', 'def')).toBeLessThan(0);
      expect(sort('def', 'abc')).toBeGreaterThan(0);
    });
  });

  // ─── buildInputsFromComponentType ────────────────────────────────────────────

  describe('buildInputsFromComponentType (private)', () => {
    let build: (type: string | null) => Record<string, any> | undefined;

    beforeEach(() => {
      build = (t) => (component as any).buildInputsFromComponentType(t);
    });

    it('returns { type: "Quality" } for "calendar-quality"', () => {
      expect(build('calendar-quality')).toEqual({ type: 'Quality' });
    });

    it('returns { type: "Cost" } for "calendar-cost"', () => {
      expect(build('calendar-cost')).toEqual({ type: 'Cost' });
    });

    it('returns { type: "Delivery" } for "calendar-delivery"', () => {
      expect(build('calendar-delivery')).toEqual({ type: 'Delivery' });
    });

    it('returns { type: "People" } for "calendar-people"', () => {
      expect(build('calendar-people')).toEqual({ type: 'People' });
    });

    it('returns undefined for an unknown component type', () => {
      expect(build('green-cross')).toBeUndefined();
    });

    it('returns undefined for null', () => {
      expect(build(null)).toBeUndefined();
    });
  });

  // ─── readStore ───────────────────────────────────────────────────────────────

  describe('readStore (private)', () => {
    it('returns {} when localStorage has no dashboard-layouts key', () => {
      expect((component as any).readStore()).toEqual({});
    });

    it('returns parsed object when localStorage has valid JSON', () => {
      (localStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key === 'dashboard-layouts'
          ? JSON.stringify({ '1': { widgets: [], name: 'My Board' } })
          : null
      );
      expect((component as any).readStore()).toEqual({ '1': { widgets: [], name: 'My Board' } });
    });

    it('returns {} when localStorage contains malformed JSON', () => {
      (localStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key === 'dashboard-layouts' ? '{{{not valid json' : null
      );
      expect((component as any).readStore()).toEqual({});
    });
  });

  // ─── isSelected ──────────────────────────────────────────────────────────────

  describe('isSelected()', () => {
    it('returns false when dbId is null', () => {
      expect(component.isSelected(makePreview({ id: '1', dbId: null }) as any)).toBeFalse();
    });

    it('returns false when dbId is not in selectedLayoutIds', () => {
      fixture.componentRef.setInput('selectedLayoutIds', [2, 3]);
      expect(component.isSelected(makePreview({ id: '1', dbId: 1 }) as any)).toBeFalse();
    });

    it('returns true when dbId is in selectedLayoutIds', () => {
      // setInput alone doesn't trigger ngOnChanges for traditional @Input(); call syncSelectionSets directly
      (component as any).selectedLayoutIdSet = new Set([1, 2]);
      expect(component.isSelected(makePreview({ id: '1', dbId: 1 }) as any)).toBeTrue();
    });
  });

  // ─── selectLayout — navigate mode ────────────────────────────────────────────

  describe('selectLayout() — navigate mode (default)', () => {
    beforeEach(() => {
      component.layoutPreviews = [makePreview({ id: '1', dbId: 10, name: 'My Layout' }) as any];
    });

    it('emits layoutSelected with the layout id', () => {
      const emitted: string[] = [];
      component.layoutSelected.subscribe((id: string) => emitted.push(id));
      component.selectLayout('1');
      expect(emitted).toEqual(['1']);
    });

    it('navigates to /dashboard/{id} after 100 ms', fakeAsync(() => {
      component.selectLayout('1');
      expect(routerMock.navigate).not.toHaveBeenCalled();
      tick(100);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/dashboard/1']);
    }));

    it('does nothing when the id is not found in layoutPreviews', fakeAsync(() => {
      const emitted: string[] = [];
      component.layoutSelected.subscribe((id: string) => emitted.push(id));
      component.selectLayout('nonexistent');
      tick(200);
      expect(emitted).toEqual([]);
      expect(routerMock.navigate).not.toHaveBeenCalled();
    }));
  });

  // ─── selectLayout — multi mode ───────────────────────────────────────────────

  describe('selectLayout() — multi mode', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('selectionMode', 'multi');
      component.layoutPreviews = [makePreview({ id: '1', dbId: 10 }) as any];
    });

    it('adds dbId to selection and emits on first click', () => {
      const emitted: number[][] = [];
      component.selectedLayoutIdsChange.subscribe((ids: number[]) => emitted.push(ids));
      component.selectLayout('1');
      expect(emitted).toEqual([[10]]);
    });

    it('removes dbId from selection and emits empty array on second click', () => {
      const emitted: number[][] = [];
      component.selectedLayoutIdsChange.subscribe((ids: number[]) => emitted.push(ids));
      component.selectLayout('1');
      component.selectLayout('1');
      expect(emitted[1]).toEqual([]);
    });

    it('isSelected returns true after selecting', () => {
      component.selectLayout('1');
      expect(component.isSelected(component.layoutPreviews[0])).toBeTrue();
    });

    it('isSelected returns false again after deselecting', () => {
      component.selectLayout('1');
      component.selectLayout('1');
      expect(component.isSelected(component.layoutPreviews[0])).toBeFalse();
    });

    it('does nothing when preview dbId is null', () => {
      component.layoutPreviews[0] = makePreview({ id: '1', dbId: null }) as any;
      const emitted: number[][] = [];
      component.selectedLayoutIdsChange.subscribe((ids: number[]) => emitted.push(ids));
      component.selectLayout('1');
      expect(emitted).toEqual([]);
    });

    it('does not emit layoutSelected in multi mode', () => {
      const emitted: string[] = [];
      component.layoutSelected.subscribe((id: string) => emitted.push(id));
      component.selectLayout('1');
      expect(emitted).toEqual([]);
    });
  });

  // ─── ngOnChanges — selectedLayoutIds ─────────────────────────────────────────

  describe('ngOnChanges — selectedLayoutIds', () => {
    it('updates isSelected when selectedLayoutIds input changes', () => {
      component.layoutPreviews = [makePreview({ id: '1', dbId: 5 }) as any];
      expect(component.isSelected(component.layoutPreviews[0])).toBeFalse();

      component.selectedLayoutIds = [5];
      component.ngOnChanges({ selectedLayoutIds: new SimpleChange([], [5], false) });

      expect(component.isSelected(component.layoutPreviews[0])).toBeTrue();
    });
  });

  // ─── loadLayoutIds — API success ─────────────────────────────────────────────

  describe('loadLayoutIds — API success path', () => {
    it('sets layoutPreviews.length from API response', () => {
      apiMock.getLayouts.and.returnValue(of([makeLayout({ id: 1, name: '1', widgets: [{} as any, {} as any] })]));
      component.ngOnInit();
      expect(component.layoutPreviews.length).toBe(1);
    });

    it('sets widgetCount from layout.widgets.length', () => {
      apiMock.getLayouts.and.returnValue(of([makeLayout({ id: 1, name: '1', widgets: [{} as any, {} as any] })]));
      component.ngOnInit();
      expect(component.layoutPreviews[0].widgetCount).toBe(2);
    });

    it('uses displayName as the preview name when provided', () => {
      apiMock.getLayouts.and.returnValue(of([makeLayout({ id: 1, name: '1', displayName: 'My Board', widgets: [] })]));
      component.ngOnInit();
      expect(component.layoutPreviews[0].name).toBe('My Board');
    });

    it('sets dbId from layout.id', () => {
      apiMock.getLayouts.and.returnValue(of([makeLayout({ id: 42, name: '1', widgets: [] })]));
      component.ngOnInit();
      expect(component.layoutPreviews[0].dbId).toBe(42);
    });

    it('results in empty layoutPreviews when API returns []', () => {
      apiMock.getLayouts.and.returnValue(of([]));
      component.ngOnInit();
      expect(component.layoutPreviews).toEqual([]);
    });
  });

  // ─── loadLayoutIds — localStorage fallback ───────────────────────────────────

  describe('loadLayoutIds — localStorage fallback on API error', () => {
    beforeEach(() => {
      apiMock.getLayouts.and.returnValue(throwError(() => new Error('network')));
    });

    it('creates a preview entry from localStorage when API fails', () => {
      (localStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key === 'dashboard-layouts'
          ? JSON.stringify({ '1': { widgets: [{} as any], name: 'Saved Layout' } })
          : null
      );
      component.ngOnInit();
      expect(component.layoutPreviews.length).toBe(1);
      expect(component.layoutPreviews[0].id).toBe('1');
    });

    it('sets widgetCount from localStorage widgets array', () => {
      (localStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key === 'dashboard-layouts'
          ? JSON.stringify({ '1': { widgets: [{}, {}] } })
          : null
      );
      component.ngOnInit();
      expect(component.layoutPreviews[0].widgetCount).toBe(2);
    });

    it('sets dbId to null for localStorage fallback entries (no DB id known)', () => {
      (localStorage.getItem as jasmine.Spy).and.callFake((key: string) =>
        key === 'dashboard-layouts'
          ? JSON.stringify({ '1': { widgets: [] } })
          : null
      );
      component.ngOnInit();
      expect(component.layoutPreviews[0].dbId).toBeNull();
    });

    it('results in empty layoutPreviews when API fails and localStorage is also empty', () => {
      component.ngOnInit();
      expect(component.layoutPreviews).toEqual([]);
    });
  });

  // ─── providedLayouts input ───────────────────────────────────────────────────

  describe('providedLayouts input', () => {
    it('uses provided layouts instead of calling API when set before ngOnInit', () => {
      // Create a fresh component so we can set providedLayouts before detectChanges
      const freshFixture = TestBed.createComponent(LayoutPreviewComponent);
      const freshComponent = freshFixture.componentInstance;
      spyOn(freshComponent as any, 'generateAllPreviews').and.returnValue(Promise.resolve());

      apiMock.getLayouts.calls.reset();
      freshComponent.providedLayouts = [makeLayout({ id: 1, name: '1', widgets: [] })];
      freshFixture.detectChanges(); // triggers ngOnInit → loadLayoutIds with providedLayouts set

      expect(apiMock.getLayouts).not.toHaveBeenCalled();
      expect(freshComponent.layoutPreviews.length).toBe(1);
    });
  });

  // ─── template ────────────────────────────────────────────────────────────────

  describe('template', () => {
    it('shows the empty-state when layoutPreviews is empty', () => {
      expect(fixture.nativeElement.querySelector('.empty-state')).toBeTruthy();
    });

    it('hides previews-grid when layoutPreviews is empty', () => {
      expect(fixture.nativeElement.querySelector('.previews-grid')).toBeNull();
    });

    it('shows previews-grid and hides empty-state when there are previews', () => {
      component.layoutPreviews = [makePreview({ id: '1' }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.previews-grid')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.empty-state')).toBeNull();
    });

    it('shows "1 widget" (singular) when widgetCount is 1', () => {
      component.layoutPreviews = [makePreview({ id: '1', widgetCount: 1 }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.widget-count').textContent).toContain('1 widget');
    });

    it('shows "N widgets" (plural) when widgetCount is 3', () => {
      component.layoutPreviews = [makePreview({ id: '1', widgetCount: 3 }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.widget-count').textContent).toContain('3 widgets');
    });

    it('shows "0 widgets" (plural) when widgetCount is 0', () => {
      component.layoutPreviews = [makePreview({ id: '1', widgetCount: 0 }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.widget-count').textContent).toContain('0 widgets');
    });

    it('displays preview.name as the card title', () => {
      component.layoutPreviews = [makePreview({ id: '1', name: 'My Dashboard' }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.layout-id').textContent.trim()).toBe('My Dashboard');
    });

    it('falls back to "Layout {id}" when name is absent', () => {
      component.layoutPreviews = [makePreview({ id: '5', name: undefined }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.layout-id').textContent.trim()).toBe('Layout 5');
    });

    it('adds "selected" class to card when isSelected is true', () => {
      fixture.componentRef.setInput('selectedLayoutIds', [1]);
      component.layoutPreviews = [makePreview({ id: '1', dbId: 1 }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.preview-card').classList).toContain('selected');
    });

    it('does not add "selected" class when isSelected is false', () => {
      component.layoutPreviews = [makePreview({ id: '1', dbId: 1 }) as any];
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.preview-card').classList).not.toContain('selected');
    });
  });
});
