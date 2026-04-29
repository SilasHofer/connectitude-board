import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CommonModule, Location } from '@angular/common';
import { ApiService, LayoutDto } from '../services/api.service';
import { LayoutSelectionService } from '../services/layout-selection.service';
import { OpenLayoutsService } from '../services/localstorage.service';
import { PendingWidgetService } from '../services/pending-widget.service';
import { WIDGET_DATA } from '../widgets/widget-data';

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
}

@Component({
  selector: 'app-configure-template',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './configure-template.html',
  styleUrls: ['./configure-template.scss'],
})
export class ConfigureTemplateComponent implements OnInit {
  private location = inject(Location);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private layoutSelection = inject(LayoutSelectionService);
  private openLayoutsService = inject(OpenLayoutsService);
  private pendingWidgetService = inject(PendingWidgetService);

  template: WidgetTemplate | null = null;
  templateWidgets: any[] = [];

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

  ngOnInit() {
    const templateName = this.route.snapshot.paramMap.get('name');
    this.template = this.templates.find(t => t.name === templateName) || null;

    if (this.template && this.template.widgets) {
      this.templateWidgets = this.template.widgets.map(w => {
        const widgetData = WIDGET_DATA.find(d => d.slug === w.slug);
        return {
          ...w,
          ...widgetData,
          img: widgetData?.img ? `/widgets/${widgetData.img}` : null
        };
      });
    }
  }

  goBack() {
    this.location.back();
  }

  configureAndAdd() {
    if (!this.template?.widgets?.length) {
      this.router.navigate(['/dashboard']);
      return;
    }

    const selectedBoard = this.layoutSelection.getSelectedBoard();
    const layoutName = this.buildLayoutName(this.template.name);
    const payload: LayoutDto = {
      name: layoutName,
      displayName: layoutName,
      boardIds: selectedBoard?.boardId ? [Number(selectedBoard.boardId)] : [],
      widgets: [],
    };

    this.api.createLayout(payload).subscribe({
      next: createdLayout => {
        const layoutId = createdLayout.id?.toString();
        if (!layoutId) {
          this.router.navigate(['/dashboard']);
          return;
        }

        this.pendingWidgetService.saveLastLayoutId(layoutId);
        this.openLayoutsService.addLayout({
          id: layoutId,
          name: payload.displayName || payload.name
        });
        this.template?.widgets?.forEach(widget => {
          this.pendingWidgetService.enqueue({
            componentType: widget.slug,
            defaultW: widget.width,
            defaultH: widget.height,
            posX: widget.posX,
            posY: widget.posY,
            layoutId,
          });
        });

        this.router.navigate(['/dashboard', layoutId]);
      },
      error: error => {
        console.error('Failed to create template layout', error);
      }
    });
  }

  private buildLayoutName(templateName: string): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    return `${templateName} - ${timestamp}`;
  }
}
