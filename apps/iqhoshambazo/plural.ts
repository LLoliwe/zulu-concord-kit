// Plural category by the language of the STRING (CLDR 49 integer rules), never a shared n === 1 rule.
// Written without type annotations: the app build concatenates this file into the browser script.
// The UI text is English today, so the UI uses "en". Other languages must pass their own locale and forms.
export const UI_LOCALE = "en";
// Pinned, exact on old phones. zu: 0 and 1 are "one". en, xh, st, tn, af: only 1 is "one".
const PINNED = {
  zu: (n) => (n === 0 || n === 1 ? "one" : "other"),
  en: (n) => (n === 1 ? "one" : "other"), xh: (n) => (n === 1 ? "one" : "other"), st: (n) => (n === 1 ? "one" : "other"),
  tn: (n) => (n === 1 ? "one" : "other"), af: (n) => (n === 1 ? "one" : "other"),
};
export function category(locale, n) { const f = PINNED[locale]; return f ? f(n) : new Intl.PluralRules(locale).select(n); }
export function plural(locale, n, forms) { return category(locale, n) === "one" ? forms.one : forms.other; }
const PL = UI_LOCALE;
export const msg = {
  day: (n) => plural(PL, n, { one: "day", other: "days" }),
  sharedWord: (n) => plural(PL, n, { one: "", other: "s" }),
  hardIs: (n) => plural(PL, n, { one: " hard word is", other: " hard words are" }),
  hardS: (n) => plural(PL, n, { one: "", other: "s" }),
  interest: (n) => plural(PL, n, { one: " interest", other: " interests" }),
  time: (n) => plural(PL, n, { one: " time", other: " times in a row" }),
  tries: (n) => plural(PL, n, { one: "try", other: "tries" }),
};
