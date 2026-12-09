import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SignupComponent } from './signup/signup.component';

@Component({
  selector: 'app-root',
  imports: [SignupComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<main><app-signup /></main>`,
})
export class AppComponent {}
