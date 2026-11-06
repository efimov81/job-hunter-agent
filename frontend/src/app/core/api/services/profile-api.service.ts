import { Injectable, inject } from '@angular/core';

import { ProfileService } from '../generated/services/profile.service';

@Injectable({
  providedIn: 'root',
})
export class ProfileApiService {
  private readonly api = inject(ProfileService);

  getProfile() {
    return this.api.apiProfileGet();
  }

  updateProfile(body: Parameters<ProfileService['apiProfilePut']>[0]['body']) {
    return this.api.apiProfilePut({ body });
  }

  getProfileVersions() {
    return this.api.apiProfileVersionsGet();
  }
}