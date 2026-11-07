
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { DatePipe, DecimalPipe } from '@angular/common';

import {
  LlmProvidersApiService,
  LlmProvider,
} from '../../core/api/services/llm-providers-api.service';

@Component({
  selector: 'app-providers',
  imports: [DatePipe, DecimalPipe],
  styleUrl: './providers.css',
  templateUrl: './providers.html',
})
export class Providers {
  private readonly api = inject(LlmProvidersApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly providers = signal<LlmProvider[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly Math = Math;

  constructor() {
    this.loadProviders();
  }

  loadProviders(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api
      .getProviders()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (providers) => {
          this.providers.set(
            [...providers].sort((a, b) => a.priority - b.priority),
          );
        },
        error: (err: unknown) => {
          this.error.set(
            err instanceof Error
              ? err.message
              : 'Failed to load LLM providers.',
          );
        },
      });
  }

  formatTokens(value: number | null): string {
    if (value === null) {
      return 'Unlimited';
    }

    return new Intl.NumberFormat('en-US', {
      notation: value >= 1_000_000 ? 'compact' : 'standard',
      maximumFractionDigits: 1,
    }).format(value);
  }
}
