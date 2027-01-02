import assert from "node:assert/strict";
import test from "node:test";

import { I18n } from "../../../i18n/index.js";

let importCounter = 0;

async function loadSubtitleLanguageLabel() {
  importCounter += 1;
  const module = await import(`./playerScreenHelpers-09-format-bytes.js?case=${importCounter}`);
  return module.subtitleLanguageLabel;
}

function withDisplayNames(DisplayNames, locale, run) {
  const originalDisplayNames = Intl.DisplayNames;
  const originalGetLocale = I18n.getLocale;
  Intl.DisplayNames = DisplayNames;
  I18n.getLocale = () => locale;
  try {
    return run();
  } finally {
    Intl.DisplayNames = originalDisplayNames;
    I18n.getLocale = originalGetLocale;
  }
}

function formatRegional(code, locale) {
  const name = new Intl.DisplayNames([locale], { type: "language" }).of(code);
  return `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`;
}

test("regional subtitle labels reuse one Intl.DisplayNames per locale", async () => {
  const subtitleLanguageLabel = await loadSubtitleLanguageLabel();
  const OriginalDisplayNames = Intl.DisplayNames;
  let constructed = 0;
  class CountingDisplayNames {
    constructor(locales, options) {
      constructed += 1;
      this.inner = new OriginalDisplayNames(locales, options);
    }

    of(code) {
      return this.inner.of(code);
    }
  }

  const english = withDisplayNames(CountingDisplayNames, "en", () => [
    subtitleLanguageLabel("pt-br"),
    subtitleLanguageLabel("pt-br"),
    subtitleLanguageLabel("es-419"),
    subtitleLanguageLabel("sr-me")
  ]);
  assert.deepEqual(english, [
    formatRegional("pt-br", "en"),
    formatRegional("pt-br", "en"),
    formatRegional("es-419", "en"),
    formatRegional("sr-ME", "en")
  ]);
  assert.equal(constructed, 1);

  const italian = withDisplayNames(CountingDisplayNames, "it", () => [
    subtitleLanguageLabel("pt-br"),
    subtitleLanguageLabel("pt-br")
  ]);
  assert.deepEqual(italian, [formatRegional("pt-br", "it"), formatRegional("pt-br", "it")]);
  assert.equal(constructed, 2);

  const englishAgain = withDisplayNames(CountingDisplayNames, "en", () =>
    subtitleLanguageLabel("es-419")
  );
  assert.equal(englishAgain, formatRegional("es-419", "en"));
  assert.equal(constructed, 2);
});

test("regional subtitle labels keep their fallbacks and do not cache failures", async () => {
  const subtitleLanguageLabel = await loadSubtitleLanguageLabel();

  const withoutDisplayNames = withDisplayNames(undefined, "en", () => [
    subtitleLanguageLabel("pt-br"),
    subtitleLanguageLabel("es-419"),
    subtitleLanguageLabel("sr-me")
  ]);
  assert.deepEqual(withoutDisplayNames, [
    "Portuguese (Brazil)",
    "Spanish (Latin America)",
    "Serbian (Montenegro)"
  ]);

  class ThrowingDisplayNames {
    constructor() {
      throw new RangeError("unsupported locale");
    }
  }
  const throwing = withDisplayNames(ThrowingDisplayNames, "fr", () => [
    subtitleLanguageLabel("pt-br"),
    subtitleLanguageLabel("es-419"),
    subtitleLanguageLabel("sr-me")
  ]);
  assert.deepEqual(throwing, [
    "Portuguese (Brazil)",
    "Spanish (Latin America)",
    "Serbian (Montenegro)"
  ]);

  const recovered = withDisplayNames(Intl.DisplayNames, "fr", () => subtitleLanguageLabel("pt-br"));
  assert.equal(recovered, formatRegional("pt-br", "fr"));
});

test("the subtitle display-name cache stays bounded", async () => {
  const subtitleLanguageLabel = await loadSubtitleLanguageLabel();
  const locales = [
    "aa",
    "ab",
    "af",
    "ak",
    "am",
    "ar",
    "as",
    "ay",
    "az",
    "ba",
    "be",
    "bg",
    "bm",
    "bn",
    "bo",
    "bs",
    "ca"
  ];
  const constructed = [];
  class CountingDisplayNames {
    constructor(localesUsed) {
      this.locale = localesUsed[0];
      constructed.push(this.locale);
    }

    of(code) {
      return code;
    }
  }

  for (const locale of locales) {
    withDisplayNames(CountingDisplayNames, locale, () => subtitleLanguageLabel("pt-br"));
  }
  assert.equal(constructed.length, locales.length);

  withDisplayNames(CountingDisplayNames, locales[1], () => subtitleLanguageLabel("pt-br"));
  assert.equal(constructed.length, locales.length + 1);
  withDisplayNames(CountingDisplayNames, locales[0], () => subtitleLanguageLabel("pt-br"));
  assert.equal(constructed.length, locales.length + 2);
});
