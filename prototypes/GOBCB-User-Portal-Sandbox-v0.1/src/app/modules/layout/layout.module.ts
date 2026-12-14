import { NgModule } from '@angular/core';
import { SharedModule } from '../shared/shared.module';
import { DefaultLayoutComponent } from './components/default/default.component';
import { ToolbarComponent } from './components/toolbar/toolbar.component';
import { ContentComponent } from './components/content/content.component';
import { FooterComponent } from './components/footer/footer.component';
import { LogoutModalComponent } from './components/logout-modal/logout-modal.component';
import { MobileApplicationModalComponent } from './components/mobile-appliation-modal/mobile-application-modal.component';
// import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
// import { HttpClient } from '@angular/common/http';
// import { MultiModuleTranslateLoader } from '@modules/shared/services/custom-translate-loader';

// export function LayoutLoaderFactory(http: HttpClient) {
//   return new MultiModuleTranslateLoader(http, [
//     // './assets/i18n/shared',   // Shared translations
//     './assets/i18n/layout', // Layout-specific translations
//   ]);
// }

@NgModule({
  declarations: [
    DefaultLayoutComponent,
    ToolbarComponent,
    ContentComponent,
    FooterComponent,
    LogoutModalComponent,
    MobileApplicationModalComponent
  ],
  imports: [
    SharedModule,
    // TranslateModule.forChild({
    //   loader: {
    //     provide: TranslateLoader,
    //     useFactory: LayoutLoaderFactory,
    //     deps: [HttpClient],
    //   },
    // }),
  ],
  exports: [],
  providers: [],
})
export class LayoutModule {}
