import { AfterViewInit, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Router, RouterLink } from '@angular/router';
import { PendingWidgetService } from '../services/pending-widget.service';
import { LayoutImageRendererService } from '../services/layout-image-renderer.service';
import { WidgetConfig } from '../services/layout-renderer.service';
import { Widget, WIDGET_DATA } from '../widgets/widget-data';

interface AutoCompleteCompleteEvent {
  originalEvent: Event;
  query: string;
}

interface DisplayWidget extends Widget {
  route: string;
}

interface WidgetTemplateWidget {
  slug: string;
  posX: number;
  posY: number;
  width: number;
  height: number;
}

interface WidgetTemplate {
  name: string;
  description: string;
  tags: string[];
  widgets?: WidgetTemplateWidget[];
  imageUrl?: string | null;
  loading?: boolean;
  error?: boolean;
}

@Component({
  selector: 'add-widget',
  standalone: true,
  imports: [CommonModule, RouterLink, AutoCompleteModule, FormsModule],
  templateUrl: './add-widget.html',
  styleUrls: ['./add-widget.scss'],
})
export class AddWidgetComponent implements OnInit, AfterViewInit {
  constructor(
    private router: Router,
    private pendingWidgetService: PendingWidgetService,
    private layoutImageRenderer: LayoutImageRendererService,
    private cdr: ChangeDetectorRef
  ) {}

  widgets: DisplayWidget[] = WIDGET_DATA.map(w => ({
    ...w,
    img: `/widgets/${ w.img }`,
    route: `/widget/${ w.slug }`
  }));

  // ===== FILTERED DISPLAY DATA =====
  showcaseWidgets: DisplayWidget[] = [];
  groupedWidgets: Map<string, DisplayWidget[]> = new Map();

  templates: WidgetTemplate[] = [
    {
      name: 'Production Overview',
      description: 'Pre-selected production dashboard with units output and calendar metrics for quality, cost and delivery.',
      tags: ['production', 'units', 'quality', 'cost', 'delivery'],
      widgets: [
        { slug: 'produced-units-yesterday', posX: 0, posY: 0, width: 4, height: 6 },
        { slug: 'calendar-quality', posX: 4, posY: 0, width: 5, height: 11 },
        { slug: 'calendar-cost', posX: 9, posY: 0, width: 5, height: 11 },
        { slug: 'calendar-delivery', posX: 14, posY: 0, width: 5, height: 11 }
      ]
    },
    {
      name: 'Team Tasks',
      description: 'Pre-selected team task dashboard with action tracking, attendance, and 5S follow-up.',
      tags: ['todo', 'attendance', '5s'],
      widgets: [
        { slug: 'todo', posX: 0, posY: 0, width: 20, height: 6 },
        { slug: 'three-week-attendance', posX: 8, posY: 6, width: 12, height: 8 },
        { slug: 'five-s-custom-tasks', posX: 0, posY: 6, width: 8, height: 8 }
      ]
    },
    {
      name: 'Standup Layout',
      description: 'Pre-selected standup layout with attendance, production, safety, task tracking, and SQCDP metrics.',
      tags: ['attendance', 'production', 'todo', 'safety', 'SQCDP'],
      widgets: [
        { slug: 'three-week-attendance', posX: 0, posY: 14, width: 15, height: 8 },
        { slug: 'produced-units-yesterday', posX: 15, posY: 15, width: 4, height: 5 },
        { slug: 'sqcdp', posX: 0, posY: 0, width: 20, height: 14 },
        { slug: 'todo', posX: 0, posY: 22, width: 20, height: 7 }
      ]
    }
  ];

  // ===== TAG FILTER =====
  allTags: string[] = [];
  selectedTags: string[] = [];
  filteredTags: string[] = [];

  ngOnInit() {
    // Initialize display
    this.showcaseWidgets = [...this.widgets];

    // Build unique tags
    this.allTags = Array.from(
      new Set(this.widgets.flatMap(w => w.tags || []))
    );

    // Group widgets by category
    this.groupWidgetsByCategory();
  }

  ngAfterViewInit() {
    this.generateTemplatePreviews();
  }

  // ==========================
  // GROUP WIDGETS BY CATEGORY
  // ==========================
  groupWidgetsByCategory() {
    this.groupedWidgets.clear();

    this.showcaseWidgets.forEach(widget => {
      const category = widget.category ?? 'Other';
      if (!this.groupedWidgets.has(category)) {
        this.groupedWidgets.set(category, []);
      }
      this.groupedWidgets.get(category)!.push(widget);
    });
  }

  get categoriesArray() {
    return Array.from(this.groupedWidgets.keys());
  }

  // ==========================
  // FILTER LOGIC (CENTRALIZED)
  // ==========================
  applyFilters() {
    this.showcaseWidgets = this.widgets.filter(widget =>
      !this.selectedTags.length ||
      this.selectedTags.every(tag => widget.tags?.includes(tag as any))
    );
    this.groupWidgetsByCategory();
  }

  // ==========================
  // TAG AUTOCOMPLETE
  // ==========================
  filterTags(event: AutoCompleteCompleteEvent) {
    const query = event.query.toLowerCase();
    this.filteredTags = this.allTags.filter(tag =>
      tag.toLowerCase().includes(query)
    );
  }

  onTagsChange() {
    this.applyFilters();
  }

  selectTemplate(template: WidgetTemplate) {
    this.router.navigate(['/template', template.name, 'configure']);
  }

  private async generateTemplatePreviews(): Promise<void> {
    for (const template of this.templates) {
      if (!template.widgets?.length || template.imageUrl) {
        continue;
      }

      template.loading = true;
      template.error = false;
      this.cdr.detectChanges();

      try {
        template.imageUrl = await this.renderTemplatePreview(template);
      } catch {
        template.error = true;
      } finally {
        template.loading = false;
        this.cdr.detectChanges();
      }
    }
  }

  private renderTemplatePreview(template: WidgetTemplate): Promise<string> {
    const widgets: WidgetConfig[] = template.widgets!.map((widget, index) => ({
      id: `template-${ this.slugify(template.name) }-${ index }`,
      x: widget.posX,
      y: widget.posY,
      w: widget.width,
      h: widget.height,
      componentType: widget.slug,
      inputs: this.layoutImageRenderer.buildInputsFromComponentType(widget.slug)
    }));

    return this.layoutImageRenderer.renderLayoutToPng(
      widgets,
      'grid-stack-preview template-grid-preview'
    );
  }

  private slugify(value: string): string {
    return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }
}
