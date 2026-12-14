import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { UserProfilePagesComponent } from './pages/user-profile-pages.component';

const routes: Routes = [
  { path: '', component: UserProfilePagesComponent },
  // { path: 'register', component: RegistrationPageComponent },
  // Add more routes for other pages as needed
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ProfileRoutingModule {}
