import { Component, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';

import {
  Vacancy,
  VacancyFolder,
} from '../../../core/api/services/vacancies-api.service';
import { TagInput } from '../../../shared/components/tag-input/tag-input';

@Component({
  selector: 'app-vacancy-card',
  imports: [DatePipe, RouterLink, TagInput],
  templateUrl: './vacancy-card.html',
})
export class VacancyCard {
  readonly vacancy = input.required<Vacancy>();
  private readonly route = inject(ActivatedRoute);
  readonly selectedFolder = signal<VacancyFolder>('INBOX');

  readonly currentFolder = () => {
    const folder = this.route.snapshot.queryParamMap.get('folder');

    return folder === 'WATCHLIST' || folder === 'ARCHIVE'
      ? folder
      : 'INBOX';
  };

  readonly currentPage = () => {
    const page = Number(this.route.snapshot.queryParamMap.get('page') ?? 1);

    return Number.isInteger(page) && page > 0 ? page : 1;
  };
}