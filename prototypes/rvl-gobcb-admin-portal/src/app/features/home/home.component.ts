import { Component, OnInit, OnDestroy } from '@angular/core';
import { CognitoService } from '../../core/services/cognito.service';
import { Subscription, timer } from 'rxjs';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss']
})
export class HomeComponent implements OnInit, OnDestroy {
  userName: string = '';
  currentDate: Date = new Date();
  currentTime: Date = new Date();
  private timerSubscription!: Subscription;

  constructor(private cognitoService: CognitoService) {}

  ngOnInit(): void {
    this.cognitoService.getUser().then(user => {
      if (user && user.attributes) {
        this.userName = user.attributes.name;
      }
    });

    // Update the time every second
    this.timerSubscription = timer(0, 1000).subscribe(() => {
      this.currentTime = new Date();
    });
  }

  ngOnDestroy(): void {
    if (this.timerSubscription) {
      this.timerSubscription.unsubscribe();
    }
  }
}
