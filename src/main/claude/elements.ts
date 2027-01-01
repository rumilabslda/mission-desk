export interface PageElement {
  ref: number;
  role: string;
  name: string;
}

const MAX_ELEMENTS = 300;
const MAX_NAME = 80;

/** `[ref] role "name"` lines for Claude, capped and escaped. */
export function formatElements(els: PageElement[]): string {
  if (els.length === 0) return '(no interactive elements found)';
  const lines = els.slice(0, MAX_ELEMENTS).map((e) => {
    const name = e.name.length > MAX_NAME ? `${e.name.slice(0, MAX_NAME)}…` : e.name;
    return `[${e.ref}] ${e.role} "${name.replace(/"/g, '\\"')}"`;
  });
  if (els.length > MAX_ELEMENTS) lines.push(`… ${els.length - MAX_ELEMENTS} more not shown`);
  return lines.join('\n');
}

/** Read the visible text (isolated world). */
export const READ_SCRIPT = `(() => { /*read*/ return (document.body?.innerText || '').slice(0, 40000); })()`;

/** Script: the role and name of an element, as get_elements lists them. */
const NAMING = `const ROLES = ['button','link','textbox','searchbox','checkbox','radio','tab','menuitem','option','combobox','switch'];
  const clean = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const roleOf = (el) => {
    const r = el.getAttribute('role');
    if (r && ROLES.includes(r)) return r;
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return 'link';
    if (tag === 'button') return 'button';
    if (tag === 'textarea' || el.isContentEditable) return 'textbox';
    if (tag === 'select') return 'combobox';
    if (tag === 'input') {
      const t = (el.getAttribute('type') || 'text').toLowerCase();
      if (t === 'checkbox' || t === 'radio') return t;
      if (t === 'search') return 'searchbox';
      if (['button','submit','reset','image'].includes(t)) return 'button';
      return 'textbox';
    }
    return r || tag;
  };
  const nameOf = (el) => {
    const labelled = el.getAttribute('aria-labelledby');
    const byId = labelled ? clean(labelled.split(/\\s+/).map((id) => document.getElementById(id)?.innerText || '').join(' ')) : '';
    return clean(el.getAttribute('aria-label')) || byId || clean(el.getAttribute('placeholder')) ||
      clean(el.getAttribute('title')) || clean(el.innerText) || clean(el.value);
  };`;

/**
 * Runs in the view's isolated world (never the page's own world). Numbers the
 * visible interactive elements 1..n and keeps them in a private map, tagged with
 * the main process's snapshot id so refs from older snapshots or pages never match.
 * Elements on screen come first. Returns the elements with their local refs.
 */
export function collectScript(snapshotId: number): string {
  return `(() => { /*collect*/
  ${NAMING}
  const selector = ['a[href]','button','input:not([type=hidden])','textarea','select','[contenteditable="true"]']
    .concat(ROLES.map((r) => '[role="' + r + '"]')).join(',');
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    return el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true;
  };
  const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
  const found = [...document.querySelectorAll(selector)].filter(visible);
  found.sort((a, b) => Number(onScreen(b)) - Number(onScreen(a)));
  const map = new Map();
  const elements = found.map((el, i) => { map.set(i + 1, el); return { ref: i + 1, role: roleOf(el), name: nameOf(el) }; });
  window.__wdRefs = { id: ${Number(snapshotId)}, map };
  return elements;
})()`;
}

/**
 * Waits for layout to settle, scrolls the element into view instantly and returns
 * its centre, but only if that point really hits the element (nothing on top).
 */
export function pointScript(snapshotId: number, ref: number): string {
  return `(async () => { /*point*/
  const st = window.__wdRefs;
  if (!st || st.id !== ${Number(snapshotId)}) return { error: 'stale' };
  const el = st.map.get(${Number(ref)});
  if (!el || !el.isConnected) return { error: 'stale' };
  const frame = () => new Promise((resolve) => {
    let done = false;
    requestAnimationFrame(() => { done = true; resolve(); });
    setTimeout(() => { if (!done) resolve(); }, 100);
  });
  await frame();
  await frame();
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  await frame();
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return { error: 'stale' };
  const x = Math.round(r.left + r.width / 2);
  const y = Math.round(r.top + r.height / 2);
  if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return { error: 'obscured' };
  const hit = document.elementFromPoint(x, y);
  if (!hit || !(hit === el || el.contains(hit))) return { error: 'obscured' };
  return { x, y };
})()`;
}

/**
 * What the element is now (a PressTarget), read right before it is pressed: a page can turn one button
 * into another after get_elements. Null when it is gone. Long text inside (an email row) isn't a label.
 */
export function describeScript(snapshotId: number, ref: number): string {
  return `(() => { /*describe*/
  ${NAMING}
  const st = window.__wdRefs;
  if (!st || st.id !== ${Number(snapshotId)}) return null;
  const el = st.map.get(${Number(ref)});
  if (!el || !el.isConnected) return null;
  const around = el.parentElement?.closest('button,a[href],[role="button"],[role="link"],[role="menuitem"]');
  const labelsOf = (e) => [nameOf(e), clean(e.getAttribute('aria-label')), clean(e.getAttribute('title')), clean(e.innerText), clean(e.value)];
  const labels = [...new Set([...labelsOf(el), ...(around ? labelsOf(around) : [])])].filter((l) => l && l.length <= 60);
  const link = el.closest('a[href]');
  let leavesTo = null;
  let opensPage = false;
  if (link) {
    const href = link.getAttribute('href').trim();
    try {
      const to = new URL(href, document.baseURI);
      const web = /^https?:$/.test(to.protocol);
      if (web && to.host !== location.host) leavesTo = to.host;
      // "#" alone is a button; the page's own "?…" stays when only the part after "#" changes.
      else opensPage = href !== '#' && ((href.startsWith('#') && href.length > 1) || (web && !to.search));
    } catch {
      leavesTo = '?';
    }
  }
  return { role: roleOf(el), name: nameOf(el), labels, leavesTo, opensPage };
})()`;
}

/** Script: whether the arrow keys (and Home, End…) would change the focused control instead of scrolling or moving in text. */
export const ARROWS_CHANGE = `/*arrows-change*/(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return false;
  if (el.tagName === 'IFRAME' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') return /^(radio|range|number|date|time|datetime-local|month|week|color)$/i.test(el.type || '');
  return /^(radio|radiogroup|slider|spinbutton|listbox|option|switch|menuitemradio)$/.test(el.getAttribute('role') || '');
})()`;

/** True when the element (or something inside it) has the keyboard focus. */
export function focusScript(snapshotId: number, ref: number): string {
  return `(() => { /*focus*/
  const st = window.__wdRefs;
  if (!st || st.id !== ${Number(snapshotId)}) return false;
  const el = st.map.get(${Number(ref)});
  if (!el || !el.isConnected) return false;
  const active = document.activeElement;
  return !!active && (active === el || el.contains(active));
})()`;
}
