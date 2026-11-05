
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize } from 'rxjs';

import { VacanciesApiService, VacanciesResponse, Vacancy } from '../../core/api/vacancies-api.service';
import { VacancyCard } from './vacancy-card/vacancy-card';

// Берём типы непосредственно из generated API service.
// type VacanciesResponse =
//   ReturnType<VacanciesApiService['getVacancies']> extends Observable<infer T>
//   ? T
//   : never;

// type Vacancy = VacanciesResponse['items'][number];

@Component({
  selector: 'app-vacancies',
  imports: [VacancyCard],
  styleUrl: './vacancies.css',
  templateUrl: './vacancies.html',
})
export class Vacancies {
  private readonly api = inject(VacanciesApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly vacancies = signal<Vacancy[]>([]);
  readonly pagination = signal<VacanciesResponse['pagination'] | null>(null);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.loadVacancies();
  }

  loadVacancies(page = 1): void {
    this.loading.set(true);
    this.error.set(null);

    this.api
      .getVacancies(page, this.pagination()?.limit ?? 20)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: (response) => {
          this.vacancies.set(response.items);
          this.pagination.set(response.pagination);
        },
        error: (err: unknown) => {
          this.error.set(
            err instanceof Error
              ? err.message
              : 'Failed to load vacancies.',
          );
        },
      });
  }

  previousPage(): void {
    const pagination = this.pagination();

    if (pagination && pagination.page > 1) {
      this.loadVacancies(pagination.page - 1);
    }
  }

  nextPage(): void {
    const pagination = this.pagination();

    if (pagination && pagination.page < pagination.totalPages) {
      this.loadVacancies(pagination.page + 1);
    }
  }
}
