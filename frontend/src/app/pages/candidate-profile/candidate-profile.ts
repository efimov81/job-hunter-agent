import { Component, inject, OnInit, signal } from '@angular/core';
import { ProfileApiService } from '../../core/api/services/profile-api.service';
import { Observable } from 'rxjs';

type CandidateProfileData =
  ReturnType<ProfileApiService['getProfile']> extends Observable<infer T>
  ? T
  : never;

@Component({
  imports: [],
  selector: 'app-candidate-profile',
  styleUrl: './candidate-profile.css',
  templateUrl: './candidate-profile.html',
})
export class CandidateProfile implements OnInit {
  private readonly profileApi = inject(ProfileApiService);

  readonly profile = signal<CandidateProfileData | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  ngOnInit() {
    this.profileApi.getProfile().subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Failed to load candidate profile:', error);
        this.error.set('Failed to load candidate profile');
        this.loading.set(false);
      },
    });
  }
}
