/**
 * Focus management for client-side navigation.
 *
 * A full page load puts screen readers at the top of the new page; a client-side
 * route change doesn't. So after navigating, the layout requests focus and the
 * next page heading to mount takes it. This works even when the page is
 * lazy-loaded and its heading appears a moment later.
 */
let pending = false;

export function requestHeadingFocus() {
  pending = true;
}

export function focusHeadingIfRequested(el: HTMLElement | null) {
  if (pending && el) {
    pending = false;
    el.focus();
  }
}
