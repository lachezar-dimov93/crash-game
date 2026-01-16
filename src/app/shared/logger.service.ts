import { Injectable, isDevMode } from '@angular/core';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

@Injectable({ providedIn: 'root' })
export class Logger {
  private readonly enabled = isDevMode();

  debug(...args: unknown[]): void {
    if (!this.enabled) return;
    console.debug(...args);
  }

  info(...args: unknown[]): void {
    if (!this.enabled) return;
    console.info(...args);
  }

  warn(...args: unknown[]): void {
    if (!this.enabled) return;
    console.warn(...args);
  }

  error(...args: unknown[]): void {
    console.error(...args);
  }
}
