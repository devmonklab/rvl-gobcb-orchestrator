import { Component, inject } from '@angular/core';
import { UserProfile } from '@modules/core/models/user-profile';
import { CommonStoreService } from '@modules/core/modules/common/store/common-store.service';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { EventStoreService } from '@modules/core/modules/events/store/event-store.service';

@Component({
    selector: 'app-root',
    templateUrl: './app.component.html',
    styleUrl: './app.component.scss',
    standalone: false
})
export class AppComponent {
  private readonly cognitoService: CognitoService = inject(CognitoService);
  private readonly identityStoreService: IdentityStoreService = inject(IdentityStoreService);
  private readonly commonStoreService: CommonStoreService = inject(CommonStoreService);
  private readonly eventStoreService: EventStoreService = inject(EventStoreService);
  title = 'ETP-Web';

  ngOnInit(): void {
    this.identityStoreService.fetchUserProfile();
    this.commonStoreService.loadCommon();
    // Preload pricing data for instant access throughout the app
    this.eventStoreService.loadProgramPricing();
  }
}


