import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';

@Component({
  selector: 'app-vacancy-analysis-item',
  imports: [DatePipe],
  templateUrl: './vacancy-analysis-item.html',
})
export class VacancyAnalysisItem {
  readonly analysis = input.required<any>(); //VacancyAnalysis
}