import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { VenueListComponent } from './pages/venue-list/venue-list.component';
import { RouterModule } from '@angular/router';
import { AuthGuard } from '../../core/guard/auth.guard';
import { CreateVenueComponent } from './pages/create-venue/create-venue.component';
import { StadiumLayoutCreateComponent } from './pages/stadium-layout-create/stadium-layout-create.component';
import { ExhibitionLayoutCreateComponent } from './pages/exhibition-layout-create/exhibition-layout-create.component';
import { GalleryDetailsComponent } from './pages/gallery-details/gallery-details.component';



@NgModule({
  declarations: [],
  imports: [
    CommonModule,
    RouterModule.forChild([
      { path: '', component: VenueListComponent, canActivate: [AuthGuard] },
      { path: 'create-venue', component: CreateVenueComponent, canActivate: [AuthGuard] },
      { path: 'update-venue/:venueId', component: CreateVenueComponent, canActivate: [AuthGuard] },
      { path: 'stadium-layout/:venueId', component: StadiumLayoutCreateComponent, canActivate: [AuthGuard] },
      { path: 'exhibition-layout/:venueId', component: ExhibitionLayoutCreateComponent, canActivate: [AuthGuard]},
      { path: 'gallery-details/:venueId', component: GalleryDetailsComponent, canActivate: [AuthGuard] },
    ])
  ]
})
export class VenueManagementRoutingModule { }
