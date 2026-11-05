import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';

import { Vacancy } from '../../../core/api/vacancies-api.service';

@Component({
  selector: 'app-vacancy-card',
  imports: [DatePipe],
  templateUrl: './vacancy-card.html',
})
export class VacancyCard {
  readonly vacancy = input.required<Vacancy>();
}