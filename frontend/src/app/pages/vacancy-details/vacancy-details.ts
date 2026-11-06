
import { Component, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY } from 'rxjs';
import { catchError, finalize, switchMap } from 'rxjs';

import {
  VacanciesApiService,
  VacancyDetails as Vacancy,
} from '../../core/api/vacancies-api.service';
import { VacancyAnalysisHistory } from './vacancy-analysis-history/vacancy-analysis-history';

@Component({
  selector: 'app-vacancy-details',
  imports: [DatePipe, RouterLink, VacancyAnalysisHistory],
  templateUrl: './vacancy-details.html',
})
export class VacancyDetails {
  private readonly api = inject(VacanciesApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly vacancy = signal<Vacancy | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly analyzing = signal(false);
  readonly analysisMessage = signal<string | null>(null);
  readonly analysisError = signal<string | null>(null);

  private currentId: string | null = null;

  readonly analysisHistory = viewChild(VacancyAnalysisHistory);

  constructor() {
    this.route.paramMap
      .pipe(
        switchMap((params) => {
          const id = params.get('id');

          if (!id) {
            this.error.set('Vacancy ID is missing.');
            this.loading.set(false);
            return EMPTY;
          }

          this.currentId = id;
          this.loading.set(true);
          this.error.set(null);
          this.vacancy.set(null);

          return this.api.getVacancy(id).pipe(
            catchError((err: unknown) => {
              this.error.set(
                err instanceof Error
                  ? err.message
                  : 'Failed to load vacancy.',
              );

              return EMPTY;
            }),
            finalize(() => this.loading.set(false)),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((vacancy) => {
        this.vacancy.set(vacancy);
      });
  }

  analyze(): void {
    if (!this.currentId || this.analyzing()) {
      return;
    }

    this.analyzing.set(true);
    this.analysisError.set(null);
    this.analysisMessage.set(null);

    this.api
      .analyzeVacancy(this.currentId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.analyzing.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.analysisMessage.set(
            response.success
              ? 'AI analysis completed successfully.'
              : 'Analysis request completed, but no successful result was returned.',
          );
          this.analysisHistory()?.reload();
        },
        error: (err: unknown) => {
          this.analysisError.set(
            err instanceof Error
              ? err.message
              : 'Failed to analyze vacancy.',
          );
        },
      });
  }
}
