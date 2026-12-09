import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';

export interface SignupRequest {
  firstName: string;
  lastName: string;
  email: string;
}

@Injectable({ providedIn: 'root' })
export class SignupService {
  private readonly http = inject(HttpClient);

  submit(request: SignupRequest) {
    return this.http.post<void>('/api/signups', request);
  }
}
