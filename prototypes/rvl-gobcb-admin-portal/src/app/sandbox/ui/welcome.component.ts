// GOBCB sandbox — welcome panel for /home.
// SANDBOX-ONLY component: none of this exists in the real portal. The real Home page
// renders blank, and three of the five roles land here right after login, so this
// panel tells them what their role can do and offers their programs to open.

import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Subscription, timer } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { ProgramService } from '../../core/services/program.service';
import { DemoAccount, currentAccount } from '../auth';
import { db } from '../db';

interface RoleGuide {
  label: string;
  /** Route the top bar opens when a program is selected. */
  route: string;
  globalMenu: string[];
  programMenu: string[];
}

const GUIDES: Record<string, RoleGuide> = {
  admin: {
    label: 'Super Admin',
    route: '/',
    globalMenu: ['Venue Management', 'Program Management', 'Site Settings — Media Configuration, Content Editor', 'Users — Regular Admins, Ticket Checkers, Seller Agents', 'Activity Log'],
    programMenu: ['Dashboard', 'Events — full life cycle, pricing, gate assignment', 'Generate Tickets', 'Reports', 'Promo & Discount', 'Issues — Issue List, Reconciliation'],
  },
  event_manager: {
    label: 'Event Manager',
    route: '/events',
    globalMenu: ['Venue Management', 'Program Management', 'Site Settings'],
    programMenu: ['Events — create, price, publish, assign checkers'],
  },
  'event_manager,ticket_manager': {
    label: 'Event & Ticket Manager',
    route: '/events',
    globalMenu: ['Venue Management', 'Program Management', 'Site Settings'],
    programMenu: ['Events', 'Generate Tickets'],
  },
  ticket_manager: {
    label: 'Ticket Manager',
    route: '/events/event-ticket',
    globalMenu: ['Home'],
    programMenu: ['Generate Tickets — reserve, download, zip, send and merge'],
  },
  ticket_operator: {
    label: 'BCB Personnel',
    route: '/',
    globalMenu: ['Home'],
    programMenu: ['Dashboard', 'Generate Tickets — bulk export, zip and back page only', 'Reports'],
  },
  customer_support: {
    label: 'Customer Support',
    route: '/issues',
    globalMenu: ['Home'],
    programMenu: ['Issues — Issue List and conversations', 'Reconciliation'],
  },
};

@Component({
  selector: 'app-sandbox-welcome',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  template: `
    <div class="grid">
      <div class="col-12">
        <div class="card">
          <div class="flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h2 class="mt-0 mb-1">Welcome back, {{ account?.name }}!</h2>
              <p class="mb-0" style="color: var(--text-color-secondary)">
                Signed in as <strong>{{ guide?.label }}</strong> · {{ account?.phone }}
              </p>
            </div>
            <div class="text-right">
              <div class="text-2xl font-bold">{{ currentTime | date: 'hh:mm a' }}</div>
              <div>{{ currentTime | date: 'fullDate' }}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="col-12 lg:col-5">
        <div class="card h-full">
          <h5 class="mt-0">Open a program</h5>
          <p class="mb-3" style="color: var(--text-color-secondary)">
            @if (hasProgramMenu) {
              Your program work starts once you select a program — the same choice as the program list in the top bar.
            } @else {
              Your work is all in the side menu; no program is needed.
            }
          </p>
          <div class="flex flex-column gap-2">
            @for (program of programs; track program.id) {
              <button pButton type="button" class="p-button-outlined justify-content-start" [label]="program.name"
                (click)="openProgram(program.id)"></button>
            } @empty {
              <p style="color: var(--text-color-secondary)">No programs are assigned to this account.</p>
            }
          </div>
        </div>
      </div>

      <div class="col-12 lg:col-7">
        <div class="card h-full">
          <h5 class="mt-0">What this role can do</h5>
          <h6 class="mb-1">Outside a program</h6>
          <ul class="pl-3 mt-0">
            @for (item of guide?.globalMenu ?? []; track item) { <li>{{ item }}</li> }
          </ul>
          <h6 class="mb-1 mt-3">Inside a program</h6>
          <ul class="pl-3 mt-0">
            @for (item of guide?.programMenu ?? []; track item) { <li>{{ item }}</li> }
            @if (!hasProgramMenu) { <li>Nothing — this role has no program menu.</li> }
          </ul>
        </div>
      </div>

      <div class="col-12">
        <div class="card prototype-note">
          <h5 class="mt-0"><i class="pi pi-info-circle mr-2"></i>This is a clickable prototype</h5>
          <p class="mb-2">
            The screens, steps and role rules are the real portal's. The data is fictional, lives only in this browser tab and
            returns to its starting state when the page is reloaded or "Reset demo data" is chosen from the profile menu.
            No SMS, email, payment or other external service is called.
          </p>
        </div>
      </div>
    </div>
  `,
  styles: `
    li { line-height: 1.8; }
    .prototype-note { border-style: dashed; }
  `,
})
export class SandboxWelcomeComponent implements OnInit, OnDestroy {
  account: DemoAccount | null = null;
  guide: RoleGuide | null = null;
  programs: { id: number; name: string }[] = [];
  currentTime = new Date();
  private clock?: Subscription;

  get hasProgramMenu(): boolean {
    return !!this.guide?.programMenu.length;
  }

  constructor(
    private readonly router: Router,
    private readonly programService: ProgramService,
  ) {}

  ngOnInit(): void {
    this.account = currentAccount();
    this.guide = GUIDES[this.account?.roles.join(',') ?? ''] ?? null;
    const allowed = this.account?.programIds ?? [];
    this.programs = db
      .table('programs')
      .rows.filter(program => !allowed.length || allowed.includes(Number(program.id)))
      .map(program => ({ id: Number(program.id), name: program.name as string }))
      .reverse();
    this.clock = timer(0, 1000).subscribe(() => (this.currentTime = new Date()));
  }

  ngOnDestroy(): void {
    this.clock?.unsubscribe();
  }

  /** Same effect as choosing the program in the top bar. */
  openProgram(programId: number): void {
    this.programService.setProgramId(programId);
    void this.router.navigate([this.guide?.route ?? '/home']);
  }
}
