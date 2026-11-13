import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';

import { SearchScenariosService } from '../generated/services/search-scenarios.service';

export type SearchScenario =
  ReturnType<SearchScenariosService['apiSearchScenariosGet']> extends Observable<(infer T)[]>
  ? T
  : never;

export type SearchScenarioCreate =
  Parameters<SearchScenariosService['apiSearchScenariosPost']>[0]['body'];

export type SearchScenarioUpdate =
  Parameters<SearchScenariosService['apiSearchScenariosIdPut']>[0]['body'];

@Injectable({
  providedIn: 'root',
})
export class SearchScenariosApiService {
  private readonly api = inject(SearchScenariosService);

  private scenariosCache$?: Observable<SearchScenario[]>;

  getScenarios(): Observable<SearchScenario[]> {
    if (!this.scenariosCache$) {
      this.scenariosCache$ = this.api.apiSearchScenariosGet().pipe(
        shareReplay(1),
      );
    }

    return this.scenariosCache$;
  }

  createScenario(body: SearchScenarioCreate) {
    return this.api.apiSearchScenariosPost({ body }).pipe(
      tap(() => {
        this.scenariosCache$ = undefined;
      }),
    );
  }

  updateScenario(id: string, body: SearchScenarioUpdate) {
    return this.api.apiSearchScenariosIdPut({ id, body }).pipe(
      tap(() => {
        this.scenariosCache$ = undefined;
      }),
    );
  }

  runScenario(id: string) {
    return this.api.apiSearchScenariosIdRunPost({ id });
  }
}