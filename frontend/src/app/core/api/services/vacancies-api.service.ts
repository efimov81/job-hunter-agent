
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { VacanciesService } from '../generated/services/vacancies.service';

export type VacanciesResponse =
  ReturnType<VacanciesService['apiVacanciesGet']> extends Observable<infer T>
  ? T
  : never;

export type Vacancy = VacanciesResponse['items'][number];

export type VacancyDetails =
  ReturnType<VacanciesService['apiVacanciesIdGet']> extends Observable<infer T>
  ? T
  : never;

export type VacancyAnalysisResponse =
  ReturnType<VacanciesService['apiVacanciesIdAnalyzePost']> extends Observable<infer T>
  ? T
  : never;

export type VacancyAnalysesResponse =
  ReturnType<VacanciesService['apiVacanciesIdAnalysesGet']> extends Observable<infer T>
  ? T
  : never;

export type VacancyAnalysisItem =
  VacancyAnalysesResponse['items'][number];

export type VacancyFolder = 'INBOX' | 'WATCHLIST' |'INTERVIEWS' | 'REJECTED' | 'ARCHIVE';

@Injectable({
  providedIn: 'root',
})
export class VacanciesApiService {
  private readonly api = inject(VacanciesService);

  getVacancies(page = 1, limit = 20, folder?: VacancyFolder) {
    return this.api.apiVacanciesGet({ page, limit, folder });
  }

  getVacancy(id: string) {
    return this.api.apiVacanciesIdGet({ id });
  }

  analyzeVacancy(id: string) {
    return this.api.apiVacanciesIdAnalyzePost({ id });
  }

  getVacancyAnalyses(id: string, page = 1, limit = 10) {
    return this.api.apiVacanciesIdAnalysesGet({ id, page, limit });
  }

  moveVacancy(id: string, folder: VacancyFolder) {
    return this.api.apiVacanciesIdFolderPatch({
      id,
      body: { folder },
    });
  }
}
