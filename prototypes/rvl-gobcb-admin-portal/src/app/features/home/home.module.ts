import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HomeComponent } from './home.component';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
// SANDBOX-ONLY: welcome panel for the otherwise blank Home page
import { SandboxWelcomeComponent } from '../../sandbox/ui/welcome.component';

@NgModule({
  declarations: [HomeComponent],
  imports: [
    CommonModule,
    ButtonModule,
    SandboxWelcomeComponent, // SANDBOX-ONLY
    RouterModule.forChild([
      { path: '', component: HomeComponent }
    ])
  ]
})
export class HomeModule { }
