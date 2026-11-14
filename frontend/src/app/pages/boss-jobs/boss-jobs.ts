import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

import { JobsApiService } from '../../core/api/services/jobs-api.service';
import { interval } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

interface Job {
  id: string;
  queue: string;
  state: string;
  data?: unknown;
  output?: unknown;
  createdOn: string;
  startedOn?: string | null;
  completedOn?: string | null;
  retryCount: number;
  retryLimit: number;
}

@Component({
  selector: 'app-boss-jobs',
  imports: [],
  templateUrl: './boss-jobs.html',
  styleUrl: './boss-jobs.css',
})
export class BossJobs {
  private readonly api = inject(JobsApiService);

  readonly jobs = signal<Job[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);

  readonly selectedQueue = signal('all');
  readonly selectedState = signal('all');
  readonly expandedJobId = signal<string | null>(null);
  readonly busyJobId = signal<string | null>(null);

  readonly queues = [
    { value: 'all', label: 'All queues' },
    { value: 'collect-vacancies', label: 'Collect vacancies' },
    { value: 'fetch-vacancy-details', label: 'Fetch vacancy details' },
    { value: 'classify-vacancies', label: 'Classify vacancies' },
  ];

  readonly states = [
    { value: 'all', label: 'All statuses' },
    { value: 'created', label: 'Created' },
    { value: 'retry', label: 'Retry' },
    { value: 'active', label: 'Active' },
    { value: 'completed', label: 'Completed' },
    { value: 'failed', label: 'Failed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  readonly filteredJobs = computed(() =>
    this.jobs().filter((job) => {
      const queueMatches =
        this.selectedQueue() === 'all' ||
        job.queue === this.selectedQueue();

      const stateMatches =
        this.selectedState() === 'all' ||
        job.state === this.selectedState();

      return queueMatches && stateMatches;
    }),
  );

  readonly stats = computed(() => {
    const jobs = this.jobs();

    return {
      total: jobs.length,
      active: jobs.filter((job) => job.state === 'active').length,
      completed: jobs.filter((job) => job.state === 'completed').length,
      failed: jobs.filter((job) => job.state === 'failed').length,
    };
  });

  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    this.loadJobs();

    interval(10_000)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (document.visibilityState === 'visible') {
          this.loadJobs();
        }
      });
  }

  loadJobs(): void {
    this.loading.set(true);
    this.error.set(null);
    this.actionMessage.set(null);

    this.api.getJobs({ limit: 500 }).subscribe({
      next: (jobs) => {
        this.jobs.set(jobs as Job[]);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(this.getErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  onQueueChange(event: Event): void {
    this.selectedQueue.set((event.target as HTMLSelectElement).value);
  }

  onStateChange(event: Event): void {
    this.selectedState.set((event.target as HTMLSelectElement).value);
  }

  toggleDetails(jobId: string): void {
    this.expandedJobId.update((current) =>
      current === jobId ? null : jobId,
    );
  }

  retryJob(job: Job): void {
    this.busyJobId.set(job.id);
    this.error.set(null);
    this.actionMessage.set(null);

    this.api.retryJob({ queue: job.queue, id: job.id }).subscribe({
      next: (response) => {
        this.actionMessage.set(response.message);
        this.busyJobId.set(null);
        this.loadJobs();
      },
      error: (err: unknown) => {
        this.error.set(this.getErrorMessage(err));
        this.busyJobId.set(null);
      },
    });
  }

  deleteJob(job: Job): void {
    if (!confirm(`Delete job ${job.id}?`)) {
      return;
    }

    this.busyJobId.set(job.id);
    this.error.set(null);
    this.actionMessage.set(null);

    this.api.deleteJob({ queue: job.queue, id: job.id }).subscribe({
      next: (response) => {
        this.actionMessage.set(response.message);
        this.busyJobId.set(null);
        this.loadJobs();
      },
      error: (err: unknown) => {
        this.error.set(this.getErrorMessage(err));
        this.busyJobId.set(null);
      },
    });
  }

  statusClass(state: string): string {
    const classes: Record<string, string> = {
      created: 'bg-slate-500/15 text-slate-300',
      retry: 'bg-amber-500/15 text-amber-300',
      active: 'bg-blue-500/15 text-blue-300',
      completed: 'bg-emerald-500/15 text-emerald-300',
      failed: 'bg-red-500/15 text-red-300',
      cancelled: 'bg-slate-500/15 text-slate-400',
    };

    return classes[state] ?? 'bg-slate-500/15 text-slate-300';
  }

  queueLabel(queue: string): string {
    return this.queues.find((item) => item.value === queue)?.label ?? queue;
  }

  formatDate(value?: string | null): string {
    if (!value) {
      return '—';
    }

    return new Date(value).toLocaleString();
  }

  formatJson(value: unknown): string {
    if (value === null || value === undefined) {
      return '—';
    }

    return JSON.stringify(value, null, 2);
  }

  private getErrorMessage(error: unknown): string {
    if (
      typeof error === 'object' &&
      error !== null &&
      'error' in error
    ) {
      const response = error.error;

      if (
        typeof response === 'object' &&
        response !== null &&
        'message' in response &&
        typeof response.message === 'string'
      ) {
        return response.message;
      }
    }

    return error instanceof Error ? error.message : 'Something went wrong';
  }
}