import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PromoManagementRoutingModule } from './promo-management-routing.module';
import { CreatePromoComponent } from './pages/create-promo/create-promo.component';
import { PromoListComponent } from './pages/promo-list/promo-list.component';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { CountUpModule } from 'ngx-countup';
import { MultiSelectModule } from 'primeng/multiselect';
import { PromoStatusTagPipe } from '../../shared/pipes/promoStatusTag.pipe';
import { CreateDiscountComponent } from './pages/create-discount/create-discount.component';
import { DiscountListComponent } from './pages/discount-list/discount-list.component';




@NgModule({
  declarations: [
    CreatePromoComponent,
    CreateDiscountComponent,
    PromoListComponent,
    DiscountListComponent,
    PromoStatusTagPipe
  ],
  imports: [
    CommonModule,
    PromoManagementRoutingModule,
    UIComponentModule,
    CountUpModule,
    MultiSelectModule
  ]
})
export class PromoManagementModule { }
