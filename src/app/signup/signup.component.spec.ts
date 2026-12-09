import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { SignupComponent } from './signup.component';

async function setup() {
  const user = userEvent.setup();
  const view = await render(SignupComponent, {
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const http = TestBed.inject(HttpTestingController);
  const field = (name: string) => screen.getByRole('textbox', { name });

  const fill = async (email = 'ada@example.com') => {
    await user.type(field('First name'), 'Ada');
    await user.type(field('Last name'), 'Lovelace');
    await user.type(field('Email address'), email);
  };
  const respond = async (status = 200) => {
    http
      .expectOne('/api/signups')
      .flush(status === 200 ? {} : null, { status, statusText: String(status) });
    await view.fixture.whenStable();
  };

  return { user, http, field, fill, respond, stable: () => view.fixture.whenStable() };
}

describe('SignupComponent', () => {
  it('renders a labelled, required input for each question in a named form', async () => {
    const { field } = await setup();

    expect(screen.getByRole('form', { name: 'Sign up for updates' })).toBeInTheDocument();
    for (const name of ['First name', 'Last name', 'Email address']) {
      expect(field(name)).toBeRequired();
    }
    expect(field('Email address')).toHaveAccessibleDescription(
      "We'll only use this to send you product updates.",
    );
  });

  it('shows an error once a field loses focus, not while typing', async () => {
    const { user, field } = await setup();

    await user.type(field('Email address'), 'ada@example');
    expect(field('Email address')).not.toHaveAttribute('aria-invalid', 'true');

    await user.tab();
    expect(field('Email address')).toHaveAttribute('aria-invalid', 'true');
    expect(field('Email address')).toHaveAccessibleDescription(
      'Enter an email address in the format name@example.com.',
    );
  });

  it('on an invalid submit, shows every error and focuses the first invalid field', async () => {
    const { user, http, field } = await setup();

    await user.type(field('First name'), '   ');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(field('First name')).toHaveFocus();
    expect(field('First name')).toHaveAccessibleDescription('Enter your first name.');
    expect(field('Last name')).toHaveAccessibleDescription('Enter your last name.');
    expect(field('Email address')).toHaveAccessibleDescription('Enter your email address.');
    http.expectNone('/api/signups');
  });

  it('submits trimmed values with a lower-case email and confirms with a focused heading', async () => {
    const { user, http, field, stable } = await setup();

    await user.type(field('First name'), '  Ada ');
    await user.type(field('Last name'), 'Lovelace');
    await user.type(field('Email address'), ' Ada@Example.COM {Enter}');

    const req = http.expectOne('/api/signups');
    const { request } = req;
    expect(request.method).toBe('POST');
    expect(request.body).toEqual({
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    });
    expect(screen.getByRole('form')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Signing up…' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    req.flush({});
    await stable();
    expect(screen.getByRole('heading', { name: 'Thanks, Ada!' })).toHaveFocus();
  });

  it('ignores further submits while one is in flight', async () => {
    const { user, http, fill } = await setup();
    await fill();

    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    await user.click(screen.getByRole('button', { name: 'Signing up…' }));

    expect(http.match('/api/signups')).toHaveLength(1);
  });

  it('"Sign up another person" shows an empty form with the first field focused', async () => {
    const { user, field, fill, respond } = await setup();
    await fill();
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    await respond();

    await user.click(screen.getByRole('button', { name: 'Sign up another person' }));

    expect(field('First name')).toHaveValue('');
    expect(field('First name')).toHaveFocus();
  });

  it('explains a conflict and keeps the input', async () => {
    const { user, field, fill, respond } = await setup();
    await fill();
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    await respond(409);

    expect(screen.getByRole('alert')).toHaveTextContent('That email address is already signed up.');
    expect(field('Email address')).toHaveValue('ada@example.com');
  });

  it('shows a generic error, and "Try again" resubmits the current values', async () => {
    const { user, http, field, fill, respond } = await setup();
    await fill('fail@example.com');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));
    await respond(500);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');

    await user.clear(field('Email address'));
    await user.type(field('Email address'), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(http.expectOne('/api/signups').request.body).toMatchObject({ email: 'ada@example.com' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
