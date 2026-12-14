import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { EventDetailPageComponent } from './pages/event-detail-page/event-detail-page.component';
import { AllEventListComponent } from './pages/all-event-list-page/all-event-list-page.component';
import { HomeEventsPageComponent } from './pages/home-events-page/home-events-page.component';
import { ContactComponent } from './pages/contact/contact.component';
import { TermsConditionsComponent } from './pages/terms-conditions/terms-conditions.component';
import { PrivacyPolicyComponent } from './pages/privacy-policy/privacy-policy.component';
import { GalleryComponent } from './pages/gallery/gallery.component';
import { MessageSentComponent } from './pages/message-sent/message-sent.component';
import { FaqComponent } from './pages/faq/faq.component';
import { AntiRacismCodeComponent } from './pages/anti-racism-code/anti-racism-code.component';
import { AntiDiscriminationPolicyComponent } from './pages/anti-discrimination-policy/anti-discrimination-policy.component';
import { TicketPricingComponent } from './pages/ticket-pricing/ticket-pricing.component';

const routes: Routes = [
  { path: '', component: HomeEventsPageComponent },
  { path: 'events', component: AllEventListComponent },
  { path: 'events/:id', component: EventDetailPageComponent },
  { path: 'contact', component: ContactComponent },
  { path: 'terms', component: TermsConditionsComponent },
  { path: 'policy', component: PrivacyPolicyComponent },
  { path: 'icc-anti-racism-code', component: AntiRacismCodeComponent },
  { path: 'icc-anti-discrimination-code', component:AntiDiscriminationPolicyComponent },
  { path: 'faq', component: FaqComponent },
  { path: 'gallery', component: GalleryComponent },
  { path: 'message-sent', component: MessageSentComponent },
  { path: 'ticket-pricing', component: TicketPricingComponent}
  //  { path: 'react', component: ReactWrapperComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class EventRoutingModule {}
