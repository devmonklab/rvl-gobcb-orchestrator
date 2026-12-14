import { Injectable } from '@angular/core';

/** SANDBOX-ONLY: same methods as the real service, nothing is tracked. */
@Injectable({
    providedIn: 'root',
})
export class AnalyticsService {
    setUserId(_userId: string): void {}
    logError(_error: Error | string): void {}
    logLogin(_userId: string): void {}
    logLogout(_userId: string): void {}
    logButtonClick(_buttonName: string, _userId?: string): void {}
    logPageView(_url: string, _userId: string | null): void {}
}
