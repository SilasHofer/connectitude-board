import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { RouterLink } from '@angular/router';
import { Widget, WIDGET_DATA } from '../widgets/widget-data';

interface AutoCompleteCompleteEvent {
  originalEvent: Event;
  query: string;
}

interface DisplayWidget extends Widget {
  route: string;
}

@Component({
  selector: 'add-widget',
  standalone: true,
  imports: [CommonModule, RouterLink, AutoCompleteModule, FormsModule],
  templateUrl: './add-widget.html',
  styleUrls: ['./add-widget.scss'],
})
export class AddWidgetComponent implements OnInit {

  widgets: DisplayWidget[] = WIDGET_DATA.map(w => ({
    ...w,
    img: `/widgets/${ w.img }`,
    route: `/widget/${ w.slug }`
  }));

  // ===== FILTERED DISPLAY DATA =====
  showcaseWidgets: DisplayWidget[] = [];
  groupedWidgets: Map<string, DisplayWidget[]> = new Map();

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
}
