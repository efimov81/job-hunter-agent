import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { VacanciesService } from './generated/services/vacancies.service';

export type VacanciesResponse =
  ReturnType<VacanciesService['apiVacanciesGet']> extends Observable<infer T>
    ? T
    : never;

export type Vacancy = VacanciesResponse['items'][number];

@Injectable({
  providedIn: 'root',
})
export class VacanciesApiService {
  private readonly api = inject(VacanciesService);

  getVacancies(page = 1, limit = 20) {
    return this.api.apiVacanciesGet({ page, limit });
  }
}