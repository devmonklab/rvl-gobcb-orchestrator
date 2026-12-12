import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CreatePromoComponent } from './pages/create-promo/create-promo.component';
import { AuthGuard } from '../../core/guard/auth.guard';
import { PromoListComponent } from './pages/promo-list/promo-list.component';
import { CreateDiscountComponent } from './pages/create-discount/create-discount.component';
import { DiscountListComponent } from './pages/discount-list/discount-list.component';
import { UnsavedChangesGuard } from '../../shared/unsave-changes-guard/unsaved-changes.guard';



@NgModule({
  declarations: [],
  imports: [RouterModule.forChild([
    { path: '', component: PromoListComponent, canActivate: [AuthGuard] },
    { path: 'discount', component: DiscountListComponent, canActivate: [AuthGuard] },
    { path: 'create', component: CreatePromoComponent, canActivate: [AuthGuard] },
    { path: 'edit-promo/:promoCodeId', component: CreatePromoComponent, canActivate: [AuthGuard] , canDeactivate: [UnsavedChangesGuard]},
    { path: 'discount/create-discount', component: CreateDiscountComponent, canActivate: [AuthGuard] },
    { path: 'discount/edit-discount/:discountId', component: CreateDiscountComponent , canActivate: [AuthGuard], canDeactivate: [UnsavedChangesGuard] }
  ])],
  exports: [RouterModule]
})
export class PromoManagementRoutingModule { }
