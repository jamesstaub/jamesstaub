// A tagged template that escapes everything interpolated into it.
//
//   html`<p class="kicker">${entry.kicker}</p>`
//
// Strings, numbers and anything else are HTML-escaped. To insert markup that
// is already HTML (another html`` result, a rendered Markdown body) it must be
// a Raw value: html`` returns one, and raw() wraps a trusted string. Arrays
// are joined; null, undefined and false print nothing.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

class Raw {
  constructor(value) {
    this.value = String(value);
  }
  toString() {
    return this.value;
  }
}

export const raw = (s) => new Raw(s ?? '');

const print = (v) => {
  if (v == null || v === false || v === true) return '';
  if (v instanceof Raw) return v.value;
  if (Array.isArray(v)) return v.map(print).join('');
  return esc(v);
};

export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => {
    out += print(v) + strings[i + 1];
  });
  return new Raw(out);
}

// attr`name` helper: prints ` name="value"` only when value is set.
export const attr = (name, value) => (value == null || value === false || value === '' ? '' : raw(` ${name}="${esc(value)}"`));

// JSON for a <script type="application/ld+json">: "<" must not end the script.
export const jsonScript = (data) => raw(JSON.stringify(data).replace(/</g, '\\u003c'));
