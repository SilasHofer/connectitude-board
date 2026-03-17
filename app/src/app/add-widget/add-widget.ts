import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { RouterLink } from '@angular/router';

interface Widget {
  id: string;
  name: string;
  category: string;
  preview: string;
  description?: string;
  img: string;
  tags?: string[];
  route: string;
}

interface AutoCompleteCompleteEvent {
  originalEvent: Event;
  query: string;
}

@Component({
  selector: 'add-widget',
  standalone: true,
  imports: [CommonModule, RouterLink, AutoCompleteModule, FormsModule],
  templateUrl: './add-widget.html',
  styleUrls: ['./add-widget.scss'],
})
export class AddWidgetComponent implements OnInit {

  widgets: Widget[] = [
    { id: '1', name: 'produced-units', category: 'Live Production Data', preview: 'Widget Preview', description: 'Shows the number of units produced yesterday', tags: ['production', 'units', 'Live Production Data'] },
    { id: '2', name: 'All Purpose', category: 'Live Production Data', preview: 'Widget Preview', description: 'A widget for live production data were you can add any API and metric', tags: ['Live Production Data', 'Metric'] },
    { id: '3', name: 'Green Cross', category: 'SQCDP', preview: 'Widget Preview', description: 'Shows the green cross performance indicator', tags: ['performance', 'SQCDP'] },
    { id: '3a', name: 'SQCDP', category: 'SQCDP', preview: 'Widget Preview', description: 'Shows all SQCDP widgets in a single view', img: '/widgets/green-cross.png', tags: ['SQCDP', 'overview'] },
    { id: '4', name: 'Quality Calendar', category: 'SQCDP', preview: 'Widget Preview', description: 'Shows the quality calendar', tags: ['quality', 'SQCDP'] },
    { id: '5', name: 'Cost Calendar', category: 'SQCDP', preview: 'Widget Preview', description: 'Shows the cost calendar', tags: ['cost', 'SQCDP'] },
    { id: '6', name: 'Delivery Calendar', category: 'SQCDP', preview: 'Widget Preview', description: 'Shows the delivery calendar', tags: ['delivery', 'SQCDP'] },
    { id: '7', name: 'People Calendar', category: 'SQCDP', preview: 'Widget Preview', description: 'Shows the people calendar', tags: ['people', 'SQCDP'] },
    { id: '8', name: 'Three Week Attendance', category: 'Övrigt', preview: 'Widget Preview', description: 'Shows the three week attendance', tags: ['attendance', 'people'] },
    { id: '9', name: 'Todo', category: 'Övrigt', preview: 'Widget Preview', description: 'Shows the todo list', tags: ['todo', 'people'] },
    { id: '10', name: '5S', category: 'Övrigt', preview: 'Widget Preview', description: 'Shows the 5S status', tags: ['5s', 'people'] },
    { id: '11', name: '5s With Custom Tasks', category: 'Övrigt', preview: 'Widget Preview', description: 'Shows the 5S status of custom tasks', tags: ['5s', 'people'] },

  ].map(w => ({
    ...w,
    img: w.img ?? `/widgets/${this.slugify(w.name)}.png`,
    route: `/widget/${this.slugify(w.name)}`
  }));
  
  // Helper function to convert to URL-friendly format
  slugify(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^\w-]/g, '');
  }

  // ===== FILTERED DISPLAY DATA =====
  showcaseWidgets: Widget[] = [];
  groupedWidgets: Map<string, Widget[]> = new Map();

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
      const category = widget.category;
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
    this.showcaseWidgets = this.widgets.filter(widget => {

      const tagsMatch =
        !this.selectedTags.length ||
        this.selectedTags.every(tag =>
          widget.tags?.includes(tag)
        );

      return tagsMatch;
    });

    // Re-group after filtering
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