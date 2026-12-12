// GOBCB sandbox — demo-account quick-fill on the login page.
// SANDBOX-ONLY component: none of this exists in the real portal.
//
// The login steps stay the real ones (phone → SMS OTP → password). Each step offers a
// one-click fill for the demo credentials so a reviewer can switch roles quickly.

import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DEMO_ACCOUNTS, DEMO_OTP, DEMO_PASSWORD } from '../auth';

export type DemoStep = 'phone' | 'otp' | 'password';

@Component({
  selector: 'app-sandbox-demo-accounts',
  standalone: true,
  imports: [ButtonModule],
  template: `
    <div class="demo-box">
      @if (step === 'phone') {
        <div class="text-xs mb-2" style="color: var(--text-color-secondary)">
          Prototype — pick a demo account, or type a phone. Password <code>{{ password }}</code>, OTP <code>{{ otp }}</code>.
        </div>
        <div class="flex flex-wrap gap-2 justify-content-center">
          @for (account of accounts; track account.phone) {
            <button type="button" pButton [label]="account.name" size="small" outlined styleClass="demo-chip"
              [title]="account.designation + ' · ' + account.phone" (click)="pick.emit(localPhone(account.phone))"></button>
          }
        </div>
        <div class="text-xs mt-2 flex flex-wrap gap-2 justify-content-center" style="color: var(--text-color-secondary)">
          @for (account of accounts; track account.phone) {
            <span>{{ account.name }} — {{ account.designation }}</span>
          }
        </div>
      } @else if (step === 'otp') {
        <div class="text-xs mb-2" style="color: var(--text-color-secondary)">Prototype — the demo OTP is <code>{{ otp }}</code>. No SMS is sent.</div>
        <button type="button" pButton [label]="'Use ' + otp" size="small" outlined (click)="pick.emit(otp)"></button>
      } @else {
        <div class="text-xs mb-2" style="color: var(--text-color-secondary)">Prototype — the demo password is <code>{{ password }}</code>.</div>
        <button type="button" pButton [label]="'Use demo password'" size="small" outlined (click)="pick.emit(password)"></button>
      }
    </div>
  `,
  styles: `
    .demo-box { border: 1px dashed var(--primary-color, #015B96); border-radius: 6px; padding: .75rem; margin: 0 .75rem 1rem; text-align: center; }
    code { font-weight: 600; }
  `,
})
export class SandboxDemoAccountsComponent {
  /** The login step the page is on. */
  @Input() step: DemoStep = 'phone';
  /** Emits the phone for the first step, and the OTP / password to fill for the next ones. */
  @Output() pick = new EventEmitter<string>();
  readonly accounts = DEMO_ACCOUNTS;
  readonly otp = DEMO_OTP;
  readonly password = DEMO_PASSWORD;

  /** The login form takes the local 10-digit number; the page adds the +880 prefix itself. */
  readonly localPhone = (phone: string): string => phone.replace(/\D/g, '').slice(-10);
}
