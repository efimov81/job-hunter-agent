import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { LlmProvidersService } from '../generated/services/llm-providers.service';

export type LlmProvidersResponse =
  ReturnType<LlmProvidersService['apiLlmProvidersGet']> extends Observable<infer T>
    ? T
    : never;

export type LlmProvider = LlmProvidersResponse[number];

export type CreateLlmProviderBody =
  Parameters<LlmProvidersService['apiLlmProvidersPost']>[0]['body'];

export type UpdateLlmProviderBody =
  Parameters<LlmProvidersService['apiLlmProvidersIdPatch']>[0]['body'];

@Injectable({
  providedIn: 'root',
})
export class LlmProvidersApiService {
  private readonly api = inject(LlmProvidersService);

  getProviders() {
    return this.api.apiLlmProvidersGet();
  }

  createProvider(body: CreateLlmProviderBody) {
    return this.api.apiLlmProvidersPost({ body });
  }

  updateProvider(id: string, body: UpdateLlmProviderBody) {
    return this.api.apiLlmProvidersIdPatch({ id, body });
  }

  deleteProvider(id: string) {
    return this.api.apiLlmProvidersIdDelete({ id });
  }
}