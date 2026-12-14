/**
 * 3rd Party Packages
 */
import { ErrorHandler, Injectable, Injector } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { LoggerService } from '../services/logger.services';
import { ErrorService } from '../services/error.service';
/**
 * Extends angular ErrorHandler class functionality with logging and error message
 */
@Injectable()
export class AppErrorHandler implements ErrorHandler {

  constructor(private injector: Injector) {}
  /**
   * Inherit handleError from ErrorHandler class of angular
   *
   * @param error
   */
  handleError(error: Error | HttpErrorResponse): void {
    const errorService = this.injector.get(ErrorService);
    const logger = this.injector.get(LoggerService);

    let message;
    if (error instanceof HttpErrorResponse) {
      // Server error
      message = errorService.getServerErrorMessage(error);
    } else {
      // Client error
      message = errorService.getClientErrorMessage(error);
    }
    // Always log errors
    if (environment.production) {
      logger.logError(message);
    } else {
      logger.logError(message);
      logger.logError(error);
    }
  }
}
