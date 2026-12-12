import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MediaConfigurationComponent } from './pages/media-configuration/media-configuration.component';
import { AuthGuard } from '../../core/guard/auth.guard';
import { CreateHeroBannerComponent } from './pages/hero banner/create-hero-banner/create-hero-banner.component';
import { CreateSponsorsBannerComponent } from './pages/sponsors-banner/create-sponsors-banner/create-sponsors-banner.component';
import { CreateGraffitiBannerComponent } from './pages/graffiti-banner/create-graffiti-banner/create-graffiti-banner.component';
import { CreateAdvertisementBannerComponent } from './pages/advertisement-banner/create-advertisement-banner/create-advertisement-banner.component';
import { CreateGalleryPageComponent } from './pages/gallery-page/create-gallery-page/create-gallery-page.component';
import { CreateContactUsComponent } from './pages/contact-us/create-contact-us/create-contact-us.component';
import { CreateRegistrationComponent } from './pages/registration/create-registration/create-registration.component';



@NgModule({
  declarations: [],
  imports: [
    CommonModule,
     [RouterModule.forChild([
         { path: '', component: MediaConfigurationComponent, canActivate: [AuthGuard] }, 
         { path: 'hero-banner/create', component: CreateHeroBannerComponent, canActivate: [AuthGuard] },  
         { path: 'hero-banner/edit/:id', component: CreateHeroBannerComponent, canActivate: [AuthGuard] },
         { path: 'sponsors-banner/create', component: CreateSponsorsBannerComponent, canActivate: [AuthGuard] },
         { path: 'sponsors-banner/edit/:id', component: CreateSponsorsBannerComponent, canActivate: [AuthGuard] },
         { path: 'graffiti-banner/create', component: CreateGraffitiBannerComponent, canActivate: [AuthGuard] },
         { path: 'graffiti-banner/edit/:id', component: CreateGraffitiBannerComponent, canActivate: [AuthGuard] },
         { path: 'advertisement-banner/create', component: CreateAdvertisementBannerComponent, canActivate: [AuthGuard] },
         { path: 'advertisement-banner/edit/:id', component: CreateAdvertisementBannerComponent, canActivate: [AuthGuard] },
         { path: 'gallery-page/create', component: CreateGalleryPageComponent, canActivate: [AuthGuard] },
         { path: 'gallery-page/edit/:id', component: CreateGalleryPageComponent, canActivate: [AuthGuard] },
         { path: 'contact-us/create', component: CreateContactUsComponent, canActivate: [AuthGuard] },
         { path: 'contact-us/edit/:id', component: CreateContactUsComponent, canActivate: [AuthGuard] },
         { path: 'register-page/create', component: CreateRegistrationComponent, canActivate: [AuthGuard] },
         { path: 'register-page/edit/:id', component: CreateRegistrationComponent, canActivate: [AuthGuard] },
         
      ])],
  ],
  exports: [RouterModule]
})
export class MediaConfigurationRoutingModule { }
