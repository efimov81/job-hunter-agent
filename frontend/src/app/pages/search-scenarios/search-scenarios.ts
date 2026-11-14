import { Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import {
  SearchScenario,
  SearchScenariosApiService,
} from '../../core/api/services/search-scenarios-api.service';
import { VacanciesApiService } from '../../core/api/services/vacancies-api.service';

@Component({
  selector: 'app-search-scenarios',
  templateUrl: './search-scenarios.html',
})
export class SearchScenarios {
  private readonly api = inject(SearchScenariosApiService);
  private readonly vacanciesApi = inject(VacanciesApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly scenarios = signal<SearchScenario[]>([]);
  readonly selectedId = signal<string | null>(null);

  readonly name = signal('');
  readonly description = signal('');
  readonly queries = signal<string[]>(['']);
  readonly perQuery = signal(10);
  readonly isActive = signal(true);

  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly runningId = signal<string | null>(null);
  readonly queueingDetails = signal(false);
  readonly queueingClassification = signal(false);

  readonly error = signal<string | null>(null);
  readonly message = signal<string | null>(null);

  constructor() {
    this.loadScenarios();
  }

  loadScenarios(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api.getScenarios()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (scenarios) => this.scenarios.set(scenarios),
        error: (err: unknown) => {
          this.error.set(
            err instanceof Error ? err.message : 'Failed to load search scenarios.',
          );
        },
      });
  }

  createNew(): void {
    this.selectedId.set(null);
    this.name.set('');
    this.description.set('');
    this.queries.set(['']);
    this.perQuery.set(10);
    this.isActive.set(true);
    this.error.set(null);
    this.message.set(null);
  }

  selectScenario(scenario: SearchScenario): void {
    this.selectedId.set(scenario.id);
    this.name.set(scenario.name);
    this.description.set(scenario.description ?? '');
    this.queries.set([...scenario.queries]);
    this.perQuery.set(scenario.perQuery);
    this.isActive.set(scenario.isActive);
    this.error.set(null);
    this.message.set(null);
  }

  addQuery(): void {
    this.queries.update((queries) => [...queries, '']);
  }

  removeQuery(index: number): void {
    this.queries.update((queries) =>
      queries.filter((_, i) => i !== index),
    );
  }

  updateQuery(index: number, value: string): void {
    this.queries.update((queries) =>
      queries.map((query, i) => i === index ? value : query),
    );
  }

  saveScenario(): void {
    const name = this.name().trim();
    const queries = this.queries()
      .map((query) => query.trim())
      .filter(Boolean);

    if (!name) {
      this.error.set('Enter a scenario name.');
      return;
    }

    if (queries.length === 0) {
      this.error.set('Add at least one search query.');
      return;
    }

    const body = {
      name,
      description: this.description().trim() || null,
      queries,
      perQuery: this.perQuery(),
      isActive: this.isActive(),
    };

    this.saving.set(true);
    this.error.set(null);
    this.message.set(null);

    const request = this.selectedId()
      ? this.api.updateScenario(this.selectedId()!, body)
      : this.api.createScenario(body);

    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (scenario) => {
          this.scenarios.update((items) => {
            const exists = items.some((item) => item.id === scenario.id);

            return exists
              ? items.map((item) => item.id === scenario.id ? scenario : item)
              : [scenario, ...items];
          });

          this.selectScenario(scenario);
          this.message.set('Scenario saved.');
        },
        error: (err: unknown) => {
          this.error.set(
            err instanceof Error ? err.message : 'Failed to save scenario.',
          );
        },
      });
  }

  runScenario(scenario: SearchScenario): void {
    if (!scenario.isActive || this.runningId()) {
      return;
    }

    this.runningId.set(scenario.id);
    this.error.set(null);
    this.message.set(null);

    this.api.runScenario(scenario.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.runningId.set(null)),
      )
      .subscribe({
        next: (result) => {
          this.message.set(
            `${result.message || 'Collection job started.'} Job ID: ${result.jobId}`,
          );
        },
        error: (err: unknown) => {
          this.error.set(
            err instanceof Error ? err.message : 'Failed to start collection.',
          );
        },
      });
  }

  fetchPendingDetails(): void {
    if (this.queueingDetails()) {
      return;
    }

    this.queueingDetails.set(true);
    this.error.set(null);
    this.message.set(null);

    this.vacanciesApi
      .fetchPendingDetails()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.queueingDetails.set(false)),
      )
      .subscribe({
        next: (result) => {
          this.message.set(`${result.message} Job ID: ${result.jobId}`);
        },
        error: (err: unknown) => {
          this.error.set(this.getApiErrorMessage(
            err,
            'Failed to queue vacancy details.',
          ));
        },
      });
  }

  classifyPendingVacancies(): void {
    if (this.queueingClassification()) {
      return;
    }

    this.queueingClassification.set(true);
    this.error.set(null);
    this.message.set(null);

    this.vacanciesApi
      .classifyPendingVacancies()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.queueingClassification.set(false)),
      )
      .subscribe({
        next: (result) => {
          this.message.set(
            result.jobId
              ? `${result.message} Job ID: ${result.jobId}`
              : result.message,
          );
        },
        error: (err: unknown) => {
          this.error.set(this.getApiErrorMessage(
            err,
            'Failed to queue vacancy classification.',
          ));
        },
      });
  }

  private getApiErrorMessage(error: unknown, fallback: string): string {
    if (
      error instanceof HttpErrorResponse &&
      typeof error.error === 'object' &&
      error.error !== null &&
      'error' in error.error &&
      typeof error.error.error === 'string'
    ) {
      return error.error.error;
    }

    return error instanceof Error ? error.message : fallback;
  }
}
