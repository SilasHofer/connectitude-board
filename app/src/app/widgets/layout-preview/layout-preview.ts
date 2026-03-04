import { Component, OnInit, AfterViewInit, ChangeDetectorRef, inject, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import domtoimage from 'dom-to-image-more';
import { LayoutRendererService, LoadableWidget, WidgetConfig } from '../../services/layout-renderer.service';
import { Router } from '@angular/router';

interface DashboardLayout {
  widgets: WidgetConfig[];
}

type LayoutStore = Record<string, DashboardLayout>;

interface LayoutPreview {
  id: string;
  widgetCount: number;
  imageUrl: string | null;
  loading: boolean;
  error: boolean;
}

@Component({
  selector: 'app-layout-preview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './layout-preview.html',
  styleUrl: './layout-preview.scss',
  styles: [`:host { display: block; width: 100%; height: 100%; }`]
})
export class LayoutPreviewComponent implements OnInit, AfterViewInit {
  private readonly STORAGE_KEY = 'dashboard-layouts';
  private router = inject(Router);

  @Output() layoutSelected = new EventEmitter<string>();

  layoutPreviews: LayoutPreview[] = [];
  isGenerating = false;

  constructor(
    private cdr: ChangeDetectorRef,
    private layoutRenderer: LayoutRendererService
  ) {}

  ngOnInit(): void {
    this.loadLayoutIds();
  }

  ngAfterViewInit(): void {
    // Wait for the component to be visible before generating previews
    let hasGenerated = false;

    const generateOnce = () => {
      if (!hasGenerated) {
        hasGenerated = true;
        this.generateAllPreviews();
        observer.disconnect();
      }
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

  private loadLayoutIds(): void {
    // Sort my number
    const store = this.readStore();
    const layoutIds = Object.keys(store).sort((a, b) => Number(a) - Number(b));

    this.layoutPreviews = layoutIds.map(id => ({
      id,
      widgetCount: store[id]?.widgets?.length || 0,
      imageUrl: null,
      loading: true,
      error: false
    }));
  }

  private readStore(): LayoutStore {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }

  private async generateAllPreviews(): Promise<void> {
    if (this.isGenerating) return;

    this.isGenerating = true;

    // Generate previews sequentially to avoid browser problems
    for (const preview of this.layoutPreviews) {
      try {
        await this.generatePreviewForLayout(preview);
      } catch (error) {
        console.error(`Failed to generate preview for layout ${preview.id}:`, error);
        preview.error = true;
        preview.loading = false;
      }
      this.cdr.detectChanges();
    }

    this.isGenerating = false;
  }

  private async generatePreviewForLayout(preview: LayoutPreview): Promise<void> {
    const store = this.readStore();
    const layout = store[preview.id];

    if (!layout || !layout.widgets || layout.widgets.length === 0) {
      preview.loading = false;
      return;
    }

    try {
      // Create a temporary container for rendering layout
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

      // Use the service to render the layout
      const { grid, componentRefs } = this.layoutRenderer.renderLayout(
        gridContainer,
        layout.widgets,
        {
          cellHeight: '55',
          margin: 16,
          staticGrid: true,
        }
      );

      // Wait for components to fully render and data to load
      const readyPromises = componentRefs
        .filter(ref => 'isReady' in ref.instance)
        .map(ref => (ref.instance as LoadableWidget).isReady());

      if (readyPromises.length > 0) {
        await Promise.race([
          Promise.all(readyPromises),
          new Promise(resolve => setTimeout(resolve, 3000)) // Safety timeout
        ]);
      } else {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }

      // Additional delay to ensure Angular change detection and DOM rendering complete
      await new Promise(resolve => setTimeout(resolve, 300));

      // Calculate max height needed
      let maxY = 0;
      layout.widgets.forEach(widget => {
        const bottom = (widget.y || 0) + (widget.h || 1);
        if (bottom > maxY) maxY = bottom;
      });
      const heightNeeded = Math.max(800, (maxY * 55) + (maxY * 16) + 32);

      // Generate image
      const dataUrl = await domtoimage.toPng(gridContainer, {
        width: 1200,
        height: heightNeeded,
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
        },
        cacheBust: true
      });

      preview.imageUrl = dataUrl;
      preview.loading = false;

      // Cleanup
      this.layoutRenderer.cleanupComponents(componentRefs);
      grid.destroy(true);
      document.body.removeChild(container);

    } catch (error) {
      console.error(`[Layout ${preview.id}] Error generating preview:`, error);
      preview.error = true;
      preview.loading = false;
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

  selectLayout(id: string): void {
    // Emit event to parent component (if used in a dialog)
    this.layoutSelected.emit(id);
    
    // Also support direct navigation (if used standalone)
    // Parent can prevent default by handling the event
    setTimeout(() => {
      this.router.navigate([`/dashboard/${id}`]);
    }, 100);
  }
}
