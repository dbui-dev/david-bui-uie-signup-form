import { FocusMonitor } from '@angular/cdk/a11y';
import { afterNextRender, Directive, ElementRef, inject } from '@angular/core';

/**
 * Focuses the host once it has rendered. Use it on the heading of content that replaces what the
 * user was focused on, so keyboard and screen reader users are not left on `<body>`.
 */
@Directive({ selector: '[appFocusOnRender]', host: { tabindex: '-1' } })
export class FocusOnRenderDirective {
  constructor() {
    const host = inject(ElementRef);
    const focusMonitor = inject(FocusMonitor);
    afterNextRender(() => focusMonitor.focusVia(host, 'program'));
  }
}
