
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiConfiguration } from '../generated/api-configuration';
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

export interface VacancyClassificationResult {
  summary: string;
  selectedTagIds: string[];
  suggestedTags: string[];
  markers: string[];
}

export interface VacancyClassificationResponse {
  success: boolean;
  classificationId: string;
  vacancyId: string;
  result: VacancyClassificationResult;
}

export interface FetchVacancyDetailsResponse {
  success: boolean;
  message: string;
  jobId: string;
}

export interface QueueVacancyClassificationResponse {
  success: boolean;
  message: string;
  jobId: string | null;
  pendingCount: number;
}

export type VacancyFolder = 'INBOX' | 'WATCHLIST' |'INTERVIEWS' | 'REJECTED' | 'ARCHIVE';

@Injectable({
  providedIn: 'root',
})
export class VacanciesApiService {
  private readonly api = inject(VacanciesService);
  private readonly http = inject(HttpClient);
  private readonly configuration = inject(ApiConfiguration);

  getVacancies(page = 1, limit = 20, folder?: VacancyFolder) {
    return this.api.apiVacanciesGet({ page, limit, folder });
  }

  getVacancy(id: string) {
    return this.api.apiVacanciesIdGet({ id });
  }

  analyzeVacancy(id: string) {
    return this.api.apiVacanciesIdAnalyzePost({ id });
  }

  classifyVacancy(id: string) {
    return this.http.post<VacancyClassificationResponse>(
      `${this.configuration.rootUrl}/api/vacancies/${encodeURIComponent(id)}/classify`,
      {},
    );
  }

  fetchPendingDetails() {
    return this.http.post<FetchVacancyDetailsResponse>(
      `${this.configuration.rootUrl}/api/vacancies/fetch-details`,
      {},
    );
  }

  classifyPendingVacancies() {
    return this.http.post<QueueVacancyClassificationResponse>(
      `${this.configuration.rootUrl}/api/vacancies/classify-pending`,
      {},
    );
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
