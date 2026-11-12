import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';

import { TagsService } from '../generated/services/tags.service';

export type Tag =
  ReturnType<TagsService['apiTagsGet']> extends Observable<(infer T)[]>
  ? T
  : never;

@Injectable({
  providedIn: 'root',
})
export class TagsApiService {
  private readonly api = inject(TagsService);

  private tagsCache$?: Observable<Tag[]>;

  getTags(): Observable<Tag[]> {
    if (!this.tagsCache$) {
      this.tagsCache$ = this.api.apiTagsGet().pipe(
        shareReplay(1),
      );
    }

    return this.tagsCache$;
  }

  createTag(name: string) {
    return this.api.apiTagsPost({
      body: { name },
    }).pipe(
      tap(() => {
        this.tagsCache$ = undefined;
      }),
    );
  }

  getVacancyTags(vacancyId: string) {
    return this.api.apiVacanciesIdTagsGet({ id: vacancyId });
  }

  setVacancyTags(vacancyId: string, tagIds: string[]) {
    return this.api.apiVacanciesIdTagsPut({
      id: vacancyId,
      body: { tagIds },
    });
  }
}
