import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MediaConfigurationComponent } from './pages/media-configuration/media-configuration.component';
import { MediaConfigurationRoutingModule } from './media-configuration-routing.module';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { HeroBannerComponent } from './pages/hero banner/hero-banner/hero-banner.component';
import { SponsorsBannerComponent } from './pages/sponsors-banner/sponsors-banner/sponsors-banner.component';
import { GraffitiBannerComponent } from './pages/graffiti-banner/graffiti-banner/graffiti-banner.component';
import { AdvertisementBannerComponent } from './pages/advertisement-banner/advertisement-banner/advertisement-banner.component';
import { CreateHeroBannerComponent } from './pages/hero banner/create-hero-banner/create-hero-banner.component';
import { TableModule } from 'primeng/table';
import { DragDropModule } from 'primeng/dragdrop';
import { CreateSponsorsBannerComponent } from './pages/sponsors-banner/create-sponsors-banner/create-sponsors-banner.component';
import { CreateGraffitiBannerComponent } from './pages/graffiti-banner/create-graffiti-banner/create-graffiti-banner.component';
import { CreateAdvertisementBannerComponent } from './pages/advertisement-banner/create-advertisement-banner/create-advertisement-banner.component';
import { GalleryPageComponent } from "./pages/gallery-page/gallery-page/gallery-page.component";
import { ContactUsComponent } from './pages/contact-us/contact-us/contact-us.component';
import { CreateGalleryPageComponent } from './pages/gallery-page/create-gallery-page/create-gallery-page.component';
import { HeaderFooterComponent } from './pages/header-footer/header-footer.component';
import { RegistrationComponent } from './pages/registration/registration/registration.component';
import { CreateRegistrationComponent } from './pages/registration/create-registration/create-registration.component';
import { CreateContactUsComponent } from './pages/contact-us/create-contact-us/create-contact-us.component';


@NgModule({
  declarations: [
    MediaConfigurationComponent,
    HeroBannerComponent,
    SponsorsBannerComponent,
    GraffitiBannerComponent,
    AdvertisementBannerComponent,
    GalleryPageComponent,
    ContactUsComponent,
    HeaderFooterComponent,
    RegistrationComponent,
    CreateHeroBannerComponent,
    CreateSponsorsBannerComponent,
    CreateGraffitiBannerComponent,
    CreateAdvertisementBannerComponent,
    CreateGalleryPageComponent,
    CreateRegistrationComponent,
    CreateContactUsComponent
  ],
  imports: [
    CommonModule,
    MediaConfigurationRoutingModule,
    UIComponentModule,
    TableModule,
    DragDropModule
]
})
export class MediaConfigurationModule { }
