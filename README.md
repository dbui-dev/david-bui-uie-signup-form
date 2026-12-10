# Sign-up form

A responsive, accessible sign-up form built with Angular 22 and Angular Material. It captures
first name, last name and email, and posts them to a mock API that returns `200`.

| Desktop                                                               | Mobile, after an empty submit                                           | Success, dark mode                                                 |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Desktop form with a validation error](docs/screenshots/desktop.png) | ![Mobile form showing three errors](docs/screenshots/mobile-errors.png) | ![Success message in dark mode](docs/screenshots/dark-success.png) |

## Prerequisites

- **Node.js 26.14.0** (pinned in [`.nvmrc`](.nvmrc); Angular 22 needs at least 24.15). With nvm,
  run `nvm install` then `nvm use`. With nvm-windows, run `nvm install 26.14.0` then
  `nvm use 26.14.0`.
- npm 11 (bundled with Node 26)

## Getting started

```bash
npm install
npm start
```

`npm start` runs the Angular dev server on <http://localhost:4200> and the
[Mockoon](https://mockoon.com/cli/) mock API on `http://127.0.0.1:3001`. The app calls the
relative URL `/api/signups`, which the dev server proxies to the mock
([`proxy.conf.json`](proxy.conf.json)).

## Scripts

| Script                  | What it does                                                 |
| ----------------------- | ------------------------------------------------------------ |
| `npm start`             | App and mock API together, opens the browser                 |
| `npm run start:ci`      | Same, without opening a browser (used by the E2E tests)      |
| `npm run mock`          | Mock API only                                                |
| `npm run build`         | Production build to `dist/`                                  |
| `npm run i18n:extract`  | Extract messages to `src/locale/messages.xlf`                |
| `npm test`              | Unit and component tests (Vitest) in watch mode              |
| `npm run test:coverage` | Single run with a coverage report in `coverage/`             |
| `npm run e2e`           | Playwright E2E tests. Starts the app and mock if not running |
| `npm run lint`          | ESLint (angular-eslint, including template accessibility)    |
| `npm run format`        | Prettier                                                     |

A husky pre-commit hook runs ESLint and Prettier on staged files.

## Structure

```
src/app/
├── app.component.ts             <main> shell
├── focus-on-render.directive.ts Moves focus to content that replaces the form
└── signup/
    ├── signup.component.*       The page: form, validation and submit states
    └── signup.service.ts        POST /api/signups
src/locale/messages.xlf          Extracted messages, ready to hand to translators
```

`SignupComponent` holds a typed `FormGroup` and a `state` signal
(`idle | submitting | success | error`). The template is plain Angular Material: one
`mat-form-field` per question.

## Adding a question

Add a control to the form group and a `mat-form-field` to the template:

```ts
company: ['', Validators.maxLength(100)],
```

```html
<mat-form-field>
  <mat-label i18n="@@signup.company">Company</mat-label>
  <input matInput formControlName="company" autocomplete="organization" />
</mat-form-field>
```

Then add `company` to `SignupRequest` and run `npm run i18n:extract`.

## Internationalisation

All copy uses Angular's built-in i18n: `i18n="@@id"` attributes in the template and
`$localize` in TypeScript. Messages have stable custom IDs so translations survive copy edits. To
add a language, translate `src/locale/messages.xlf` into `messages.<locale>.xlf`, register it
under `i18n.locales` in `angular.json` and build with `ng build --localize`.

## Mock API

The Mockoon environment is in [`mock-api/signup-api.mockoon.json`](mock-api/signup-api.mockoon.json).

| Request                               | Response                                             |
| ------------------------------------- | ---------------------------------------------------- |
| `POST /api/signups`                   | **200** `{ "id": "<uuid>", "status": "subscribed" }` |
| … with `"email": "taken@example.com"` | **409** `{ "message": "Email already registered" }`  |
| … with an email containing `fail@`    | **500** `{ "message": "Internal server error" }`     |

Every response has 600 ms of latency, so you can see the loading state.

## Testing

- **Component tests** (Vitest, [Testing Library](https://testing-library.com/docs/angular-testing-library/intro/)
  and `user-event`) query the page the way a user or screen reader does: by role and accessible
  name (`getByRole('textbox', { name: 'First name' })`). They assert values, focus, accessible
  descriptions and `aria-*` state, and check the HTTP request with `HttpTestingController`.
- **E2E tests** (Playwright, desktop and mobile) run against the real dev server and mock: the
  `200` with the normalised payload, the server error with retry, the conflict, and
  [axe](https://github.com/dequelabs/axe-core) WCAG 2.2 AA scans of the idle, validation, API-error
  and success states in light and dark mode. Each scan writes an HTML report to `axe-report/`
  (for example `axe-report/desktop-light-idle.html`) and attaches it to the Playwright report.

### Running the E2E tests and axe scans

```bash
npx playwright install chromium   # first time only
npm run e2e                       # starts the app and mock if they are not running
npx playwright show-report        # Playwright report, with each axe report attached
```

The axe reports are also written to `axe-report/`, one HTML file per project, colour scheme and
state. Open one in a browser to see violations, passed rules and items that need a manual check.
Automated scans find only some WCAG issues, so keyboard and screen reader checks are still needed.

## Test reports

> These reports are included in the repo to show the results of the tests without having to run
> the app. Normally they would be left out of the repo and git-ignored, as `coverage/`,
> `playwright-report/` and `axe-report/` are here.

| Report                                                              | Result                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------ |
| [Unit test coverage](docs/screenshots/test-reports/coverage.png)    | 8 tests; 99% of statements, 100% of branches and lines |
| [Playwright](docs/screenshots/test-reports/playwright.png)          | 10 E2E tests passed, with each axe report attached     |
| [axe (desktop, light, idle)](docs/screenshots/test-reports/axe.png) | 16 scans, no WCAG 2.2 AA violations                    |

The links are screenshots, because GitHub shows HTML files as source. The full reports are in
[`docs/test-reports/`](docs/test-reports/): open them from a local clone in a browser. They are
snapshots from `npm run test:coverage` and `npm run e2e`.

## Accessibility

- Material form fields give every input a visible label, and link its hint and error with
  `aria-describedby`. Inputs set `aria-required`; errors set `aria-invalid` (Material leaves it
  off empty required fields, where the error description already says what is missing).
- Errors appear once a field is touched or the form is submitted, never while you first type.
  They are read when the field is focused, so there are no competing live regions.
- An invalid submit focuses the first invalid field, after its error has rendered.
- While submitting, the form sets `aria-busy`, and the button uses Material's
  `disabledInteractive` so it stays focusable with `aria-disabled` and further submits are
  ignored.
- API errors appear in a `role="alert"` region with a **Try again** button that resubmits the
  form. Your input is kept.
- On success, `FocusOnRenderDirective` moves focus to the "Thanks" heading, so focus is not lost
  when the form is removed. "Sign up another person" puts focus back in the first field.
- The Material theme follows the system light or dark setting (`color-scheme: light dark`).

## Decisions and trade-offs

- **Angular Material rather than hand-written components.** Form fields, buttons, cards, the
  theme and dark mode come from Material, so the only custom CSS is page layout. It also supplies
  the ARIA wiring for form fields, which is easy to get wrong by hand.
- **One component, written out.** Three inputs do not justify a form engine, field configs or a
  container/presentational split. An explicit template is the quickest thing to review and the
  most familiar to extend.
- **Focus handling without `ElementRef` in the component.** Inputs are focused through
  `viewChildren(MatInput)` and `MatInput.focus()`; the success heading uses a small directive.
- **Reactive Forms rather than Signal Forms**, which are still experimental.
- **Mockoon rather than MSW.** It makes a real HTTP request you can see in DevTools, and the same
  mock serves manual testing and the E2E tests.
- **Error messages come from the app, not the server.** A 409 says the email is already signed
  up; anything else gets a generic message, so server details never reach the screen.

## Scope, and what I'd do next

The code is kept to the size of the brief (60–120 minutes), so a reviewer can follow the whole
flow in one component. Patterns I'd add once there is a reason for them:

- **Split `SignupComponent`** into a presentational form and a container once the form is reused
  or a second form appears. On a larger app I'd do this from the start, to keep components
  presentational by default.
- **An HTTP interceptor for error mapping** once there is more than one endpoint.
- **A schema-driven form library** ([ngx-formly](https://formly.dev/)) if questions become
  conditional or multi-step.
- **An async validator** for "email already registered".
