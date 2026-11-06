import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VacancyAnalysisHistory } from './vacancy-analysis-history';

describe('VacancyAnalysisHistory', () => {
  let component: VacancyAnalysisHistory;
  let fixture: ComponentFixture<VacancyAnalysisHistory>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VacancyAnalysisHistory],
    }).compileComponents();

    fixture = TestBed.createComponent(VacancyAnalysisHistory);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
