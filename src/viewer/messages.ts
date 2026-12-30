const en = {
  previous: "Previous",
  next: "Next",
  split: "Side by side",
  whitespace: "Ignore whitespace",
  total: "All changes",
  binary: "binary",
  toggleFile: "Fold or unfold the file",
  progress: (opened: number, total: number) => `${opened} of ${total} steps opened`,
  categories: {
    code: "Code",
    tests: "Tests",
    translations: "Translations",
    docs: "Documentation",
    config: "Configuration",
    generated: "Generated files",
    total: "Total",
  },
  unmodifiedLines: "{count, plural, one {# unmodified line} other {# unmodified lines}}",
};

const fr: typeof en = {
  previous: "Précédent",
  next: "Suivant",
  split: "Côte à côte",
  whitespace: "Ignorer les espaces",
  total: "Diff complet",
  binary: "binaire",
  toggleFile: "Replier ou déplier le fichier",
  progress: (opened, total) => `${opened} ${opened > 1 ? "étapes ouvertes" : "étape ouverte"} sur ${total}`,
  categories: {
    code: "Code",
    tests: "Tests",
    translations: "Traductions",
    docs: "Documentation",
    config: "Configuration",
    generated: "Fichiers générés",
    total: "Total",
  },
  unmodifiedLines: "{count, plural, one {# ligne inchangée} other {# lignes inchangées}}",
};

export const locale = navigator.language.startsWith("fr") ? "fr" : "en";
export const messages = { en, fr }[locale];
