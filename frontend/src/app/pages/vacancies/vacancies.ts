import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

import { VacanciesApiService, VacanciesResponse, Vacancy, VacancyFolder } from '../../core/api/services/vacancies-api.service';
import { VacancyCard } from './vacancy-card/vacancy-card';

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

  readonly selectedFolder = signal<VacancyFolder>('INBOX');

  readonly folders: { value: VacancyFolder; label: string }[] = [
    { value: 'INBOX', label: 'Inbox' },
    { value: 'WATCHLIST', label: 'Watchlist' },
    { value: 'INTERVIEWS', label: 'Interviews' },
    { value: 'REJECTED', label: 'Rejected' },
    { value: 'ARCHIVE', label: 'Archive' },
  ];

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const value = params.get('folder');

        const validFolders: VacancyFolder[] = [
          'INBOX',
          'WATCHLIST',
          'INTERVIEWS',
          'REJECTED',
          'ARCHIVE',
        ];

        const folder: VacancyFolder =
          validFolders.find((item) => item === value) ?? 'INBOX';

        const pageParam = Number(params.get('page') ?? 1);
        const page =
          Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

        this.selectedFolder.set(folder);
        this.loadVacancies(page);
      });
  }

  loadVacancies(page = 1): void {
    this.loading.set(true);
    this.error.set(null);

    this.api
      .getVacancies(
        page,
        this.pagination()?.limit ?? 20,
        this.selectedFolder(),
      )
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
      this.navigateToPage(pagination.page - 1);
    }
  }

  nextPage(): void {
    const pagination = this.pagination();

    if (pagination && pagination.page < pagination.totalPages) {
      this.navigateToPage(pagination.page + 1);
    }
  }

  private navigateToPage(page: number): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page },
      queryParamsHandling: 'merge',
    });
  }

  selectFolder(folder: VacancyFolder): void {
    if (this.selectedFolder() === folder) {
      return;
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        folder,
        page: 1,
      },
      queryParamsHandling: 'merge',
    });
  }

  moveVacancy(id: string, folder: VacancyFolder): void {
    this.api
      .moveVacancy(id, folder)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.loadVacancies(this.pagination()?.page ?? 1);
        },
        error: (err: unknown) => {
          this.error.set(
            err instanceof Error ? err.message : 'Failed to move vacancy.',
          );
        },
      });
  }

  folderLabel(): string {
    return this.folders.find(
      (folder) => folder.value === this.selectedFolder(),
    )?.label ?? 'Inbox';
  }
}
