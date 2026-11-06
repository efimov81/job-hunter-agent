
import { Component, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import {
  VacanciesApiService,
  VacancyAnalysisItem,
} from '../../../core/api/vacancies-api.service';

@Component({
  selector: 'app-vacancy-analysis-history',
  imports: [DatePipe],
  templateUrl: './vacancy-analysis-history.html',
})
export class VacancyAnalysisHistory {
  private readonly api = inject(VacanciesApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly vacancyId = input.required<string>();

  readonly analyses = signal<VacancyAnalysisItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.vacancyId();
      this.reload();
    });
  }

  reload(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api
      .getVacancyAnalyses(this.vacancyId())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (response) => this.analyses.set(response.items),
        error: (err: unknown) => {
          this.error.set(
            err instanceof Error
              ? err.message
              : 'Failed to load analysis history.',
          );
        },
      });
  }
}
