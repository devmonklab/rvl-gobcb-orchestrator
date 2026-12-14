import { inject, Injectable } from '@angular/core';
import { GoogleAnalyticsService } from 'ngx-google-analytics';

@Injectable({
    providedIn: 'root',
})
export class AnalyticsService {

    private readonly gaService = {set: (...args: any[]) => {}, event: (...args: any[]) => {}};

    setUserId(userId: string): void {
        this.gaService.set('user_id', userId);
    }

    logError(error: Error | string): void {
        const errorMessage = error instanceof Error ? error.message : error;
        this.gaService.event('error', 'exception', errorMessage, 1);
    }

    logLogin(userId: string): void {
        this.gaService.event('user', 'login', userId, 1);
    }

    logLogout(userId: string): void {
        this.gaService.event('user', 'logout', userId, 1);
    }

    logButtonClick(buttonName: string, userId?: string): void {
        const label = userId ? `${buttonName} by ${userId}` : buttonName;
        this.gaService.event('interaction', 'button_click', label, 1);
    }

    logPageView(url: string, userId: string | null): void {
        const label = userId ? `${url} by ${userId}` : url;
        this.gaService.event('page_view', 'navigation', label, 1);
    }
}