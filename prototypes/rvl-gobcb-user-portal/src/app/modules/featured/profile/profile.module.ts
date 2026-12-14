import { NgModule } from '@angular/core';
import { SharedModule } from '@modules/shared/shared.module';
import { ProfileRoutingModule } from './profile-routing.module';
import { UserProfilePagesComponent } from './pages/user-profile-pages.component';

@NgModule({
  declarations: [
    UserProfilePagesComponent,
  ],
  imports: [ SharedModule, ProfileRoutingModule ],
  exports: [],
  providers: [],
})
export class ProfileModule {}
