const en = {
  previous: "Previous",
  next: "Next",
  split: "Side by side",
  whitespace: "Ignore whitespace",
  total: "All changes",
  binary: "binary",
  unmodifiedLines: "{count, plural, one {# unmodified line} other {# unmodified lines}}",
};

const fr: typeof en = {
  previous: "Précédent",
  next: "Suivant",
  split: "Côte à côte",
  whitespace: "Ignorer les espaces",
  total: "Diff complet",
  binary: "binaire",
  unmodifiedLines: "{count, plural, one {# ligne inchangée} other {# lignes inchangées}}",
};

export const locale = navigator.language.startsWith("fr") ? "fr" : "en";
export const messages = { en, fr }[locale];
