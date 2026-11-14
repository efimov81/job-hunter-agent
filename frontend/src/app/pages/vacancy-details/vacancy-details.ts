
import { Component, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY } from 'rxjs';
import { catchError, finalize, switchMap } from 'rxjs';

import {
  VacanciesApiService,
  VacancyClassificationResult,
  VacancyDetails as Vacancy,
  VacancyFolder,
} from '../../core/api/services/vacancies-api.service';
import { VacancyAnalysisHistory } from './vacancy-analysis-history/vacancy-analysis-history';
import { TagInput } from '../../shared/components/tag-input/tag-input';

@Component({
  selector: 'app-vacancy-details',
  imports: [DatePipe, RouterLink, VacancyAnalysisHistory, TagInput],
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

  readonly classifying = signal(false);
  readonly classificationMessage = signal<string | null>(null);
  readonly classificationError = signal<string | null>(null);
  readonly classificationRefreshError = signal<string | null>(null);
  readonly classificationResult = signal<VacancyClassificationResult | null>(null);

  private currentId: string | null = null;

  readonly analysisHistory = viewChild(VacancyAnalysisHistory);

  readonly returnFolder = (): VacancyFolder => {
    const folder = this.route.snapshot.queryParamMap.get('folder');

    const folders: VacancyFolder[] = [
      'INBOX',
      'WATCHLIST',
      'INTERVIEWS',
      'REJECTED',
      'ARCHIVE',
    ];

    return folders.find((item) => item === folder) ?? 'INBOX';
  };

  readonly returnPage = (): number => {
    const page = Number(this.route.snapshot.queryParamMap.get('page') ?? 1);

    return Number.isInteger(page) && page > 0 ? page : 1;
  };

  private readonly router = inject(Router);

  readonly moving = signal(false);
  readonly moveError = signal<string | null>(null);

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
          this.classificationMessage.set(null);
          this.classificationError.set(null);
          this.classificationRefreshError.set(null);
          this.classificationResult.set(null);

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

  classify(): void {
    const id = this.currentId;

    if (!id || this.classifying()) {
      return;
    }

    if (!this.vacancy()?.description?.trim()) {
      this.classificationError.set(
        'Fetch the vacancy description before classifying it.',
      );
      return;
    }

    this.classifying.set(true);
    this.classificationError.set(null);
    this.classificationRefreshError.set(null);
    this.classificationMessage.set(null);
    this.classificationResult.set(null);

    this.api
      .classifyVacancy(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.classifying.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (this.currentId !== id) {
            return;
          }

          this.classificationResult.set(response.result);
          this.classificationMessage.set('Vacancy classification completed.');

          this.api
            .getVacancy(id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (vacancy) => {
                if (this.currentId === id) {
                  this.vacancy.set(vacancy);
                }
              },
              error: (error: unknown) => {
                if (this.currentId === id) {
                  this.classificationRefreshError.set(
                    `Classification completed, but tags could not be refreshed: ${this.getApiErrorMessage(error, 'Unknown error')
                    }`,
                  );
                }
              },
            });
        },
        error: (error: unknown) => {
          if (this.currentId === id) {
            this.classificationError.set(
              this.getApiErrorMessage(error, 'Failed to classify vacancy.'),
            );
          }
        },
      });
  }

  private getApiErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse && typeof error.error === 'object' && error.error !== null) {
      if ('message' in error.error && typeof error.error.message === 'string') {
        return error.error.message;
      }

      if ('error' in error.error && typeof error.error.error === 'string') {
        return error.error.error;
      }
    }

    return error instanceof Error ? error.message : fallback;
  }

  moveToFolder(folder: VacancyFolder): void {
    if (!this.currentId || this.moving()) {
      return;
    }

    this.moving.set(true);
    this.moveError.set(null);

    this.api
      .moveVacancy(this.currentId, folder)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.moving.set(false)),
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/vacancies'], {
            queryParams: { folder: 'INBOX' },
          });
        },
        error: (err: unknown) => {
          this.moveError.set(
            err instanceof Error ? err.message : 'Failed to move vacancy.',
          );
        },
      });
  }
}
