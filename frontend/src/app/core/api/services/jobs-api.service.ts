
import { Injectable, inject } from '@angular/core';

import { JobsService } from '../generated/services/jobs.service';

@Injectable({
  providedIn: 'root',
})
export class JobsApiService {
  private readonly api = inject(JobsService);

  getJobs(params?: Parameters<JobsService['apiJobsGet']>[0]) {
    return this.api.apiJobsGet(params);
  }

  deleteJob(params: Parameters<JobsService['apiJobsQueueIdDelete']>[0]) {
    return this.api.apiJobsQueueIdDelete(params);
  }

  retryJob(params: Parameters<JobsService['apiJobsQueueIdRetryPost']>[0]) {
    return this.api.apiJobsQueueIdRetryPost(params);
  }
}
