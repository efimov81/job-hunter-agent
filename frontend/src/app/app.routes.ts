import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'vacancies',
    pathMatch: 'full',
  },
  {
    path: 'vacancies',
    loadComponent: () =>
      import('./pages/vacancies/vacancies').then(m => m.Vacancies),
  },
  {
    path: 'vacancies/:id',
    loadComponent: () =>
      import('./pages/vacancy-details/vacancy-details')
        .then(m => m.VacancyDetails),
  },
  {
    path: 'analyses',
    loadComponent: () =>
      import('./pages/ai-analyses/ai-analyses').then(m => m.AiAnalyses),
  },
  {
    path: 'profile',
    loadComponent: () =>
      import('./pages/candidate-profile/candidate-profile').then(m => m.CandidateProfile),
  },
  {
    path: 'history',
    loadComponent: () =>
      import('./pages/history/history').then(m => m.History),
  },
  {
    path: 'providers',
    loadComponent: () =>
      import('./pages/providers/providers').then(m => m.Providers),
  },
  {
    path: '**',
    redirectTo: 'vacancies',
  },
];