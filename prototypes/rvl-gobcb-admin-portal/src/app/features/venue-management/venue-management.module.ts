import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { VenueListComponent } from './pages/venue-list/venue-list.component';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { VenueManagementRoutingModule } from './venue-management-routing.module';
import { CreateVenueComponent } from './pages/create-venue/create-venue.component';
import { StadiumLayoutCreateComponent } from './pages/stadium-layout-create/stadium-layout-create.component';
import { ExhibitionLayoutCreateComponent } from './pages/exhibition-layout-create/exhibition-layout-create.component';
import { GalleryDetailsComponent } from './pages/gallery-details/gallery-details.component';
// SANDBOX-ONLY: prototype helpers used by the venue pages (sample map picker, venue map panel)
import { SandboxSampleSvgComponent } from '../../sandbox/ui/sample-svg-picker.component';
import { SandboxVenueMapComponent } from '../../sandbox/ui/venue-map.component';



@NgModule({
  declarations: [
    VenueListComponent,
    CreateVenueComponent,
    StadiumLayoutCreateComponent,
    ExhibitionLayoutCreateComponent,
    GalleryDetailsComponent
  ],
  imports: [
    CommonModule, 
    UIComponentModule,
    VenueManagementRoutingModule,
    SandboxSampleSvgComponent, SandboxVenueMapComponent, // SANDBOX-ONLY
  ]
})
export class VenueManagementModule { }
