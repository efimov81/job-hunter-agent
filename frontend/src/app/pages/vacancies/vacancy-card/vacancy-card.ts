import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { Vacancy } from '../../../core/api/vacancies-api.service';

@Component({
  selector: 'app-vacancy-card',
  imports: [DatePipe, RouterLink],
  templateUrl: './vacancy-card.html',
})
export class VacancyCard {
  readonly vacancy = input.required<Vacancy>();
}