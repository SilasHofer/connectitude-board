import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../services/api.service';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-test',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './test.html',
  styleUrl: './test.scss',
})
export class TestComponent {
  private api = inject(ApiService);
  machines = signal<any[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);

  fetchMachines(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.getMachines().subscribe({
      next: (data) => {
        this.machines.set(Array.isArray(data) ? data : [data]);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err.message || 'Failed to fetch machines');
        this.loading.set(false);
      },
    });
  }
}
