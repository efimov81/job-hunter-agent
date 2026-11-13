
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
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
  readonly showCreateForm = signal(false);
  readonly providerName = signal<'groq' | 'openrouter'>('groq');
  readonly apiKey = signal('');
  readonly defaultModel = signal('');
  readonly priority = signal(1);
  readonly dailyTokenLimit = signal('');
  readonly enabled = signal(true);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly createError = signal<string | null>(null);
  readonly message = signal<string | null>(null);
  readonly Math = Math;

  readonly providerTypes = [
    { value: 'groq', label: 'Groq' },
    { value: 'openrouter', label: 'OpenRouter' },
  ] as const;

  constructor() {
    this.loadProviders();
  }

  openCreateForm(): void {
    this.showCreateForm.set(true);
    this.providerName.set('groq');
    this.apiKey.set('');
    this.defaultModel.set('');
    this.priority.set(
      this.providers().reduce(
        (nextPriority, provider) =>
          Math.max(nextPriority, provider.priority + 1),
        1,
      ),
    );
    this.dailyTokenLimit.set('');
    this.enabled.set(true);
    this.createError.set(null);
    this.message.set(null);
  }

  closeCreateForm(): void {
    this.showCreateForm.set(false);
    this.createError.set(null);
  }

  saveProvider(event: SubmitEvent): void {
    event.preventDefault();

    const apiKey = this.apiKey().trim();
    const defaultModel = this.defaultModel().trim();
    const priority = this.priority();
    const dailyTokenLimitValue = this.dailyTokenLimit().trim();
    const dailyTokenLimit = dailyTokenLimitValue
      ? Number(dailyTokenLimitValue)
      : null;

    if (!apiKey || !defaultModel) {
      this.createError.set('Enter an API key and a default model.');
      return;
    }

    if (!Number.isInteger(priority) || priority < 1) {
      this.createError.set('Priority must be a positive whole number.');
      return;
    }

    if (
      dailyTokenLimit !== null &&
      (!Number.isInteger(dailyTokenLimit) || dailyTokenLimit < 1)
    ) {
      this.createError.set(
        'Daily token limit must be a positive whole number or empty.',
      );
      return;
    }

    this.saving.set(true);
    this.createError.set(null);
    this.message.set(null);

    this.api
      .createProvider({
        name: this.providerName(),
        apiKey,
        defaultModel,
        priority,
        dailyTokenLimit,
        enabled: this.enabled(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (provider) => {
          this.providers.update((providers) =>
            [...providers, provider].sort(
              (a, b) => a.priority - b.priority,
            ),
          );
          this.closeCreateForm();
          this.message.set('Provider added.');
        },
        error: (err: unknown) => {
          this.createError.set(
            err instanceof HttpErrorResponse &&
              typeof err.error === 'object' &&
              err.error !== null &&
              'error' in err.error &&
              typeof err.error.error === 'string'
              ? err.error.error
              : err instanceof Error
                ? err.message
                : 'Failed to add provider.',
          );
        },
      });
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
