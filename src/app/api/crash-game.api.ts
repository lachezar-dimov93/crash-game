import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PlaceBetRequest {
  gameRoundId: number;
  amount: number; // fixed 1.00
  isFreeBet: boolean;
  sequence: number; // 0
  betIndex: number; // 0
  autoCashoutMultiplier?: number;
}

export interface CashoutRequest {
  betReferenceId: string;
  partialCashout: boolean; // false
  sequence: number; // 1
}

@Injectable({ providedIn: 'root' })
export class CrashGameApi {
  constructor(private http: HttpClient) {}

  requestPlaceBet(
    apiBaseUrl: string,
    sessionToken: string,
    body: PlaceBetRequest
  ): Observable<unknown> {
    return this.http.post(`${apiBaseUrl}/request-place-bet`, body, {
      headers: this.authHeaders(sessionToken),
    });
  }

  requestCashout(
    apiBaseUrl: string,
    sessionToken: string,
    body: CashoutRequest
  ): Observable<unknown> {
    return this.http.post(`${apiBaseUrl}/request-cashout-bet`, body, {
      headers: this.authHeaders(sessionToken),
    });
  }

  private authHeaders(sessionToken: string): HttpHeaders {
    return new HttpHeaders({
      Authorization: sessionToken,
    });
  }
}
