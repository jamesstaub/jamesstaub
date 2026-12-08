/**
 * BaseElement
 * -----------------------------------------------------------------------------
 * A minimal foundation for the site's custom elements: the same small idiom as
 * a BaseComponent that owns a DOM subtree, except the browser owns the
 * lifecycle. The element is its own root.
 *
 * Responsibilities:
 *   - Calls render() once the element is in the document.
 *   - Tracks listeners bound via bindEvent() and removes them on teardown().
 *   - Gives subclasses q()/qAll() scoped to the element.
 *
 * What it does *not* do:
 *   - No state, no templating, no shadow DOM. The server-rendered children
 *     are the content; a component enhances them and must leave a usable
 *     page behind if it never runs.
 */
export default class BaseElement extends HTMLElement {
  /** Registry of all event listeners bound via bindEvent() */
  _boundEvents = [];

  connectedCallback() {
    this.render();
  }

  disconnectedCallback() {
    this.teardown();
  }

  /**
   * Bind an event handler and track it for cleanup.
   * @param {EventTarget} el
   * @param {string} evt
   * @param {Function} handler
   * @param {AddEventListenerOptions} [options]
   */
  bindEvent(el, evt, handler, options) {
    if (!el) return;
    el.addEventListener(evt, handler, options);
    this._boundEvents.push({ el, evt, handler, options });
  }

  /** Remove all events previously bound via bindEvent(). */
  unbindAll() {
    for (const { el, evt, handler, options } of this._boundEvents) {
      el.removeEventListener(evt, handler, options);
    }
    this._boundEvents.length = 0;
  }

  /** Called when the element leaves the document. Override for extra cleanup. */
  teardown() {
    this.unbindAll();
  }

  /**
   * Subclasses implement render(): enhance the existing children. Called each
   * time the element is connected, so it must be safe to run twice.
   */
  render() {}

  /** querySelector(), scoped to this element. */
  q(selector) {
    return this.querySelector(selector);
  }

  /** querySelectorAll(), scoped to this element, as an Array. */
  qAll(selector) {
    return Array.from(this.querySelectorAll(selector));
  }

  /** Define the element once; safe if two bundles both include it. */
  static define(tag) {
    if (!customElements.get(tag)) customElements.define(tag, this);
  }
}
