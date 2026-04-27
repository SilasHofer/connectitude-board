import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  SimpleChanges
} from '@angular/core';
import { Router } from '@angular/router';
import domtoimage from 'dom-to-image-more';
import { ApiService, LayoutDto } from '../../services/api.service';
import { LayoutRendererService, LoadableWidget, WidgetConfig } from '../../services/layout-renderer.service';

interface DashboardLayout {
  widgets: WidgetConfig[];
  name?: string;
}

type LayoutStore = Record<string, DashboardLayout>;

interface LayoutPreview {
  id: string;
  dbId: number | null;
  name?: string;
  widgetCount: number;
  imageUrl: string | null;
  loading: boolean;
  error: boolean;
  layoutData?: LayoutDto | null;
}

@Component({
  selector: 'app-layout-preview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './layout-preview.html',
  styleUrl: './layout-preview.scss',
  styles: [`:host {
    display: block;
    width: 100%;
    height: 100%;
  }`]
})
export class LayoutPreviewComponent implements OnInit, AfterViewInit {
  private readonly STORAGE_KEY = 'dashboard-layouts';
  private readonly sortLayoutIds = (a: string, b: string) => {
    const aNum = Number(a);
    const bNum = Number(b);
    if (Number.isFinite(aNum) && Number.isFinite(bNum)) {
      return aNum - bNum;
    }
    if (Number.isFinite(aNum)) return -1;
    if (Number.isFinite(bNum)) return 1;
    return a.localeCompare(b);
  };
  private router = inject(Router);

  @Output() layoutSelected = new EventEmitter<string>();
  @Output() selectedLayoutIdsChange = new EventEmitter<number[]>();

  @Input() selectionMode: 'navigate' | 'multi' = 'navigate';
  @Input() selectedLayoutIds: number[] = [];
  @Input() providedLayouts: LayoutDto[] | null = null;

  layoutPreviews: LayoutPreview[] = [];
  isGenerating = false;

  private generatingIds = new Set<string>();
  private hasGenerated = false;
  private previewCache = new Map<string, string>();
  private readonly PREVIEW_CACHE_KEY = 'layout-preview-cache';
  private selectedLayoutIdSet = new Set<number>();

  constructor(
    private cdr: ChangeDetectorRef,
    private layoutRenderer: LayoutRendererService,
    private api: ApiService
  ) {
  }

  ngOnInit(): void {
    this.syncSelectionSets();
    this.loadCache();
    this.loadLayoutIds();
    
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedLayoutIds']) {
      this.syncSelectionSets();
    }

    if (changes['providedLayouts'] && !changes['providedLayouts'].firstChange) {
      this.loadLayoutIds();
    }
  }

  refresh(): void {
    this.loadLayoutIds(true);
  }

  ngAfterViewInit(): void {
    const generateOnce = () => {
      if (this.hasGenerated) return;
      this.hasGenerated = true;
      this.generateAllPreviews();
      observer.disconnect();
    };

    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        generateOnce();
      }
    });

    const element = document.querySelector('app-layout-preview');
    if (element) {
      observer.observe(element);
    }

    // Fallback: if IntersectionObserver doesn't fire within 500ms
    // (e.g., component is in a modal/dialog), generate anyway
    setTimeout(() => {
      generateOnce();
    }, 500);
  }

  private loadLayoutIds(andGenerate = false): void {
    const store = this.readStore();
    if (this.providedLayouts?.length) {
      this.setLayoutPreviews(this.providedLayouts, store, andGenerate);
      return;
    }

    // Try to load from database first
    this.api.getLayouts().subscribe({
      next: layouts => {
        this.layoutPreviews = this.buildPreviewsFromLayouts(layouts, store, andGenerate);

        this.cdr.detectChanges();

        const toRegenerate = this.layoutPreviews.filter((preview) => preview.loading).map((preview) => preview.id);
        if (andGenerate && toRegenerate.length > 0) {
          this.generatePreviewsForIds(toRegenerate);
        } else if (andGenerate && toRegenerate.length === 0) {
          // Nothing changed, mark all as not loading
          this.layoutPreviews.forEach(p => p.loading = false);
          this.cdr.detectChanges();
        }
      },
      error: () => {
        // Fallback to localStorage if API fails
        const layoutIds = Object.keys(store).sort(this.sortLayoutIds);
        const existingPreviews = new Map(this.layoutPreviews.map(p => [p.id, p]));

        this.layoutPreviews = layoutIds.map(id => {
          const newWidgetCount = store[id]?.widgets?.length || 0;
          const existing = existingPreviews.get(id);
          const name = store[id]?.name;

          if (existing && existing.widgetCount === newWidgetCount && existing.imageUrl) {
            return existing;
          }

          return {
            id,
            dbId: null,
            name,
            widgetCount: newWidgetCount,
            imageUrl: existing?.imageUrl || null,
            loading: andGenerate,
            error: false
          };
        });

        this.cdr.detectChanges();
        this.generatePendingPreviews(andGenerate);
      }
    });
  }

  private readStore(): LayoutStore {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  private yieldFrame(): Promise<void> {
    return new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  }

  private async generateAllPreviews(): Promise<void> {
    if (this.isGenerating) return;

    this.isGenerating = true;

    for (const preview of this.layoutPreviews) {
      await this.yieldFrame();
      try {
        await this.generatePreviewForLayout(preview);
      } catch (error) {
        console.error(`Failed to generate preview for layout ${ preview.id }:`, error);
        preview.error = true;
        preview.loading = false;
      }
      this.cdr.detectChanges();
    }

    this.isGenerating = false;
  }

  private async generatePreviewForLayout(preview: LayoutPreview): Promise<void> {
    if (this.generatingIds.has(preview.id)) return;

    this.generatingIds.add(preview.id);

    try {
      let layout: DashboardLayout | null = null;

      try {
        const apiLayout = preview.layoutData ?? await this.api.getLayout(preview.id).toPromise();
        if (apiLayout) {
          layout = {
            widgets: apiLayout.widgets.map((w, idx) => ({
              id: `widget-${ idx + 1 }`,
              x: w.posX,
              y: w.posY,
              w: w.width,
              h: w.height,
              componentType: w.type ?? undefined,
              inputs: this.buildInputsFromComponentType(w.type)
            }))
          };
        }
      } catch {
        const store = this.readStore();
        layout = store[preview.id];
      }

      if (!layout || !layout.widgets || layout.widgets.length === 0) {
        preview.loading = false;
        return;
      }

      const cacheKey = this.getCacheKey(preview, layout);

      if (this.previewCache.has(cacheKey)) {
        preview.imageUrl = this.previewCache.get(cacheKey)!;
        preview.loading = false;
        return;
      }

      try {
        const container = document.createElement('div');
        container.style.position = 'fixed';
        container.style.left = '0';
        container.style.top = '0';
        container.style.width = '1200px';
        container.style.minHeight = '800px';
        container.style.padding = '16px';
        container.style.opacity = '0';
        container.style.pointerEvents = 'none';
        container.style.zIndex = '-1000';

        const gridContainer = document.createElement('div');
        gridContainer.className = 'grid-stack-preview';
        gridContainer.style.minHeight = '800px';
        container.appendChild(gridContainer);
        document.body.appendChild(container);

        const {grid, componentRefs} = this.layoutRenderer.renderLayout(
          gridContainer,
          layout.widgets,
          {
            cellHeight: '55',
            margin: 16,
            staticGrid: true,
          }
        );

        // Wait for widgets
        const readyPromises = componentRefs
          .filter(ref => 'isReady' in ref.instance)
          .map(ref => (ref.instance as LoadableWidget).isReady());

        if (readyPromises.length > 0) {
          await Promise.race([
            Promise.all(readyPromises),
            new Promise(resolve => setTimeout(resolve, 1500))
          ]);
        } else {
          await new Promise(resolve => setTimeout(resolve, 500));
        }

        await new Promise(resolve => setTimeout(resolve, 100));

        // Calculate height
        let maxY = 0;
        layout.widgets.forEach(widget => {
          const bottom = (widget.y || 0) + (widget.h || 1);
          if (bottom > maxY) maxY = bottom;
        });

        const heightNeeded = Math.max(800, (maxY * 55) + (maxY * 16) + 32);

        // Render image
        const dataUrl = await domtoimage.toPng(gridContainer, {
          width: 1200,
          height: heightNeeded,
          style: {
            transform: 'scale(1)',
            transformOrigin: 'top left',
          },
        });

        preview.imageUrl = dataUrl;
        preview.loading = false;

        this.previewCache.set(cacheKey, dataUrl);
        this.saveCache();


        this.layoutRenderer.cleanupComponents(componentRefs);
        grid.destroy(true);
        document.body.removeChild(container);

        

      } catch (error) {
        console.error(`[Layout ${ preview.id }] Error generating preview:`, error);
        preview.error = true;
        preview.loading = false;
      }

    } finally {
      this.generatingIds.delete(preview.id);
    }
  }

  async regeneratePreviews(): Promise<void> {
    this.layoutPreviews.forEach(preview => {
      preview.loading = true;
      preview.error = false;
      preview.imageUrl = null;
    });
    await this.generateAllPreviews();
  }

  private async generatePreviewsForIds(ids: string[]): Promise<void> {
    for (const id of ids) {
      const preview = this.layoutPreviews.find(p => p.id === id);
      if (preview) {
        await this.yieldFrame();
        try {
          await this.generatePreviewForLayout(preview);
        } catch (error) {
          console.error(`Failed to generate preview for layout ${ id }:`, error);
          preview.error = true;
          preview.loading = false;
        }
        this.cdr.detectChanges();
      }
    }
  }

  selectLayout(id: string): void {
    const preview = this.layoutPreviews.find((item) => item.id === id);
    if (!preview) {
      return;
    }

    if (this.selectionMode === 'multi') {
      this.toggleSelectedLayout(preview);
      return;
    }

    // Emit event to parent component (if used in a dialog)
    this.layoutSelected.emit(id);

    // Also support direct navigation (if used standalone)
    // Parent can prevent default by handling the event
    setTimeout(() => {
      this.router.navigate([`/dashboard/${ id }`]);
    }, 100);
  }

  isSelected(preview: LayoutPreview): boolean {
    return preview.dbId !== null && this.selectedLayoutIdSet.has(preview.dbId);
  }

  private toggleSelectedLayout(preview: LayoutPreview): void {
    if (preview.dbId === null) {
      return;
    }

    if (this.selectedLayoutIdSet.has(preview.dbId)) {
      this.selectedLayoutIdSet.delete(preview.dbId);
    } else {
      this.selectedLayoutIdSet.add(preview.dbId);
    }

    this.selectedLayoutIdsChange.emit([...this.selectedLayoutIdSet]);
  }

  private buildInputsFromComponentType(componentType: string | null): Record<string, any> | undefined {
    switch (componentType) {
      case 'calendar-quality':
        return {type: 'Quality'};
      case 'calendar-cost':
        return {type: 'Cost'};
      case 'calendar-delivery':
        return {type: 'Delivery'};
      case 'calendar-people':
        return {type: 'People'};
      default:
        return undefined;
    }
  }

  private getCacheKey(preview: LayoutPreview, layout: DashboardLayout): string {
    const structure = layout.widgets.map(w => ({
      x: w.x,
      y: w.y,
      w: w.w,
      h: w.h,
      type: w.componentType
    }));

    return `${ preview.id }-${ JSON.stringify(structure) }`;
  }

  private saveCache(): void {
    const obj = Object.fromEntries(this.previewCache);
    localStorage.setItem(this.PREVIEW_CACHE_KEY, JSON.stringify(obj));
  }

  private loadCache(): void {
    try {
      const raw = localStorage.getItem(this.PREVIEW_CACHE_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw);
      this.previewCache = new Map(Object.entries(parsed));
    } catch {
      this.previewCache = new Map();
    }
  }

  private syncSelectionSets(): void {
    this.selectedLayoutIdSet = new Set(this.selectedLayoutIds);
  }

  private buildPreviewsFromLayouts(layouts: LayoutDto[], store: LayoutStore, andGenerate: boolean): LayoutPreview[] {
    const layoutIds = [...new Set(layouts.map((layout) => layout.name))].sort(this.sortLayoutIds);
    const existingPreviews = new Map(this.layoutPreviews.map((preview) => [preview.id, preview]));

    return layoutIds.map((id) => {
      const layout = layouts.find((item) => item.name === id);
      const newWidgetCount = layout?.widgets?.length || 0;
      const existing = existingPreviews.get(id);
      const name = layout?.displayName || store[id]?.name;

      if (existing && existing.widgetCount === newWidgetCount && existing.imageUrl) {
        return {
          ...existing,
          dbId: layout?.id ?? existing.dbId,
          name,
          layoutData: layout ?? existing.layoutData ?? null,
        };
      }

      return {
        id,
        dbId: layout?.id ?? null,
        name,
        widgetCount: newWidgetCount,
        imageUrl: existing?.imageUrl || null,
        loading: andGenerate,
        error: false,
        layoutData: layout ?? null,
      };
    });
  }

  private setLayoutPreviews(layouts: LayoutDto[], store: LayoutStore, andGenerate: boolean): void {
    this.layoutPreviews = this.buildPreviewsFromLayouts(layouts, store, andGenerate);
    this.cdr.detectChanges();

    this.generatePendingPreviews(andGenerate);
  }

  private generatePendingPreviews(andGenerate: boolean): void {
    if (!andGenerate) {
      return;
    }

    const idsToGenerate = this.layoutPreviews
      .filter((preview) => preview.loading)

      .map((preview) => preview.id);

    if (idsToGenerate.length > 0) {

      this.generatePreviewsForIds(idsToGenerate);
      return;
    }

    this.layoutPreviews.forEach((preview) => {
      preview.loading = false;
    });

    this.cdr.detectChanges();
  }
}
