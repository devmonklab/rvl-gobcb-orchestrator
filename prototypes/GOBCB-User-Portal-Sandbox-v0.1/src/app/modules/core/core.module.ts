import { ErrorHandler, isDevMode, ModuleWithProviders, NgModule, Optional, SkipSelf } from "@angular/core";
import { AppErrorHandler } from "./providers/app-error.handler";
import { SharedModule } from "@modules/shared/shared.module";
import { StoreModule } from "@ngrx/store";
import { metaReducers, REDUCER_TOKEN } from "./modules/core.reducer";
import { StoreDevtoolsModule } from '@ngrx/store-devtools';
import { EffectsModule } from "@ngrx/effects";
import { IdentityEffects } from "./modules/identity/store/identity.effects";
import { NavigationActionTiming, RouterState, StoreRouterConnectingModule } from "@ngrx/router-store";
import { routerStateCustomStateSerializer } from "./services/router.serializer";
import { provideHttpClient, withFetch } from "@angular/common/http";
import { CommonEffects } from "./modules/common/store/common.effects";
import { commonReducer } from "./modules/common/store/common.reducer";
import { EventEffects } from "./modules/events/store/event.effects";
import { eventReducer } from "./modules/events/store/event.reducer";

@NgModule({
    declarations: [],
    imports: [
      SharedModule,
      StoreModule.forRoot(REDUCER_TOKEN, {metaReducers}),
      StoreModule.forFeature('common', commonReducer),
      StoreModule.forFeature('events', eventReducer),
      StoreDevtoolsModule.instrument({maxAge: 25, logOnly: !isDevMode()}),
      EffectsModule.forRoot([IdentityEffects]),
      EffectsModule.forFeature([CommonEffects, EventEffects]),
      StoreRouterConnectingModule.forRoot({
        routerState: RouterState.Minimal,
        serializer: routerStateCustomStateSerializer,
        navigationActionTiming: NavigationActionTiming.PreActivation
      }),
    ],
    exports: [StoreRouterConnectingModule],
    providers: [provideHttpClient(withFetch())],
})
export class CoreModule {

    constructor(@Optional() @SkipSelf() parentModule?: CoreModule) {
        // Do not allow multiple injections
        if (parentModule) {
          throw new Error('CoreModule has already been loaded. Import this module in the AppModule only.');
        }
      }
      
    static forRoot(): ModuleWithProviders<CoreModule> {
        return {
          ngModule: CoreModule,
          providers: [
            {
              provide: ErrorHandler,
              useClass: AppErrorHandler
            }
          ]
        };
      }
 }