import { inject, Injectable } from "@angular/core";
import { ActivatedRouteSnapshot, Resolve, Router } from "@angular/router";
import { AvailableTicketTypeEnum } from "@modules/core/enums/Enums";
import { IdentityStoreService } from "@modules/core/modules/identity/store/identity-store.service";
import { EventApiService } from "@modules/core/services/api/event-api.service";
import { StorageService } from "@modules/core/services/storage.service";
import { CognitoService } from "@modules/shared/services/cognito.service";
import { NavigationService } from "@modules/shared/services/navigation.service";
import { catchError, map, Observable, of } from "rxjs";

@Injectable({
  providedIn: 'root'
})
export class VenueDetailsResolverService implements Resolve<any> {
  private readonly eventApiService: EventApiService = inject(EventApiService);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly cognitoService = inject(CognitoService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly router: Router = inject(Router);
  private readonly navigationService: NavigationService = inject(NavigationService);

  private readonly availableTicketType = AvailableTicketTypeEnum;

  resolve(route: ActivatedRouteSnapshot): Observable<any> {
    const eventId = route.paramMap.get('id');

    return this.eventApiService.getVenueDetailsByEventId(eventId).pipe(
      map(venueDetails => {
        if (venueDetails.availabilityStatus !== this.availableTicketType.AvailableNow &&
          venueDetails.availabilityStatus !== this.availableTicketType.LimitedAvailability) {
          this.navigationService.navigate([]);
          return null;
        }
        return venueDetails;
      }),
      catchError(error => {
        if (error === 'No current user') {
          this.cognitoService
            .signOut({ skipFederatedLogout: true })
            .then(() => {
              this.storage.removeItem('rvl_cognito_auth');
              this.identity.clearUserProfile();
              this.navigationService.navigate(['auth', 'login']);
            })
        }
        else {
          this.navigationService.navigate([]);
        }
        return of(null);
      })
    );
  }
}