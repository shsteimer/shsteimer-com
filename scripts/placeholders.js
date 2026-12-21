/*
 * UI labels (button names, screen-reader text, short phrases around data) come from the
 * placeholders sheet, /placeholders.json, with columns Key and Text, so every word on the site
 * is authored content and none lives in code. Each call passes a fallback, shown while a key
 * is missing from the sheet: the words in use before the sheet existed, or a [label: …] slot
 * for words not written yet.
 *
 * head.html preloads the sheet, so labels needed before first paint don't wait on it.
 */

let sheet;

/**
 * @returns {Promise<Object<string, string>>} the sheet as key → text, fetched once per page
 */
export function fetchPlaceholders() {
  sheet ??= fetch('/placeholders.json')
    .then((resp) => (resp.ok ? resp.json() : {}))
    .then(({ data = [] }) => Object.fromEntries(data
      .filter((row) => row.Key && row.Text)
      .map((row) => [row.Key.trim(), row.Text.trim()])))
    .catch(() => ({}));
  return sheet;
}

/**
 * @param {string} key the label's key in the sheet
 * @param {string} fallback shown when the sheet has no text for the key
 * @returns {Promise<string>} the label
 */
export async function label(key, fallback) {
  const placeholders = await fetchPlaceholders();
  return placeholders[key] ?? fallback;
}
