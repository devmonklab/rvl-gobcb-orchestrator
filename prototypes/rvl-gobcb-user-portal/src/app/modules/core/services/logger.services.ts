/* eslint-disable */
/**
 * 3rd Party Imports
 */
import { Injectable } from '@angular/core';
import { AppConfig } from '../models/config';
/**
 * Local Imports
 */

enum LoggingLevel {
  none = 'None',
  info = 'Info',
  warning = 'Warning',
  error = 'Error'
}
/**
 * Global Logging Service to show logs based on LoggingLevel enum set from environment variables
 *
 * @usageNotes
 * ### Log Info in SomeComponent
 *
 * ```
 * export class SomeComponent {
 *   constructor(private logger: LoggerService) {
 *     this.logger.logInfo('Data Loaded', { data: 'Some Data' });
 *   }
 * }
 * ```
 *
 */
@Injectable({
  providedIn: 'root'
})
export class LoggerService {
  //private configuration: AppConfig;
  private level = LoggingLevel.warning;
  /**
   * Constructs environment configuration and sets LoggingLevel
   *
   *
   */
  constructor() {
  }
  /**
   * Logs Error
   *
   * @param message
   * @param optionalParams
   */
  logError(message: any, ...optionalParams: any[]) {
    this.log(message, LoggingLevel.error, optionalParams);
  }
  /**
   * Logs Warning
   *
   * @param message
   * @param optionalParams
   */
  logWarning(message: any, ...optionalParams: any[]) {
    this.log(message, LoggingLevel.warning, optionalParams);
  }
  /**
   * Logs Info
   *
   * @param message
   * @param optionalParams
   */
  logInfo(message: any, ...optionalParams: any[]) {
    this.log(message, LoggingLevel.info, optionalParams);
  }
  /**
   * Base log function that executes native console logs conditionally
   *
   * @param message
   * @param level
   * @param optionalParams
   */
  private log(message: any, level = LoggingLevel.warning, ...optionalParams: any[]) {
    if (this.shouldLog(level)) {
      switch (level) {
        // case LoggingLevel.error:
        //   console.error(message, optionalParams);
        //   break;
        case LoggingLevel.warning:
          break;
        case LoggingLevel.info:
          break;
        // default:
        //   console.debug(message, optionalParams);
      }
    }
  }
  /**
   * Sets logging permissions from environment variables
   *
   * @param level
   */
  private shouldLog(level: LoggingLevel) {
    if (this.level === LoggingLevel.none) {
      return false;
    } else if (this.level === LoggingLevel.error) {
      return level === LoggingLevel.error;
    } else if (this.level === LoggingLevel.warning) {
      return level === LoggingLevel.error || level === LoggingLevel.warning;
    } else if (this.level === LoggingLevel.info) {
      return level === LoggingLevel.error || level === LoggingLevel.warning || level === LoggingLevel.info;
    } else {
      return true;
    }
  }
}
