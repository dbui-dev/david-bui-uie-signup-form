import { type HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  Injector,
  signal,
  viewChildren,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatInput, MatInputModule } from '@angular/material/input';
import { FocusOnRenderDirective } from '../focus-on-render.directive';
import { SignupService } from './signup.service';

/** Like `Validators.required`, but whitespace-only input also counts as empty. */
const requiredText = (control: AbstractControl<string>) =>
  control.value.trim() ? null : { required: true };

/** `Validators.email` accepts `name@host`; sign-ups need a dotted domain such as `example.com`. */
const emailFormat = Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);

@Component({
  selector: 'app-signup',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatInputModule,
    FocusOnRenderDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './signup.component.html',
  styleUrl: './signup.component.scss',
})
export class SignupComponent {
  private readonly signup = inject(SignupService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly inputs = viewChildren(MatInput);

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', requiredText],
    lastName: ['', requiredText],
    email: ['', [requiredText, emailFormat]],
  });
  protected readonly state = signal<'idle' | 'submitting' | 'success' | 'error'>('idle');
  protected readonly errorMessage = signal('');
  protected readonly firstName = signal('');

  protected submit(): void {
    if (this.state() === 'submitting') return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.focusInput((inputs) => inputs.find((input) => input.ngControl?.invalid));
      return;
    }

    const { firstName, lastName, email } = this.form.getRawValue();
    const request = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
    };
    this.state.set('submitting');
    this.signup
      .submit(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.firstName.set(request.firstName);
          this.form.reset();
          this.state.set('success');
        },
        // The form stays rendered with the user's input, ready for a retry.
        error: (error: HttpErrorResponse) => {
          this.errorMessage.set(
            error.status === 409
              ? $localize`:@@signup.error.conflict:That email address is already signed up.`
              : $localize`:@@signup.error.generic:Something went wrong and you have not been signed up. Please try again.`,
          );
          this.state.set('error');
        },
      });
  }

  protected restart(): void {
    this.state.set('idle');
    this.focusInput(([first]) => first);
  }

  /** Focuses an input after the next render, so its error state is read out with it. */
  private focusInput(pick: (inputs: readonly MatInput[]) => MatInput | undefined): void {
    afterNextRender(() => pick(this.inputs())?.focus(), { injector: this.injector });
  }
}
