import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { environment } from '../../../../environments/environment';
import { CommonService } from '../../../shared/services/common.service';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RaffleDrawWinnerService {
  resourceUrl: string;
  private readonly bookingUrl = environment.services.booking;
  private readonly ticketingUrl = environment.services.ticketing;

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getRaffleDrawWinners(eventId?: number) {
    return this.http.get<any[]>(
      eventId ? `${this.resourceUrl}/raffle-draw?eventId=${eventId}` : `${this.resourceUrl}/raffle-draw`
    );
  }

  validateTicket(eventId: number, ticketNumber: string): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/raffle-draw/details/${eventId}/${ticketNumber}`);
  }

  addWinner(winnerData: any): Observable<any> {
    return this.http.post(`${this.resourceUrl}/raffle-draw`, winnerData);
  }

}
