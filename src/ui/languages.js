/** For the choice of a language, others work with the name of the file */
const LANGUAGES = [
  'ar',
  'bg',
  'bn',
  'ca',
  'cs',
  'da',
  'de',
  'el',
  'en',
  'es',
  'et',
  'fa',
  'fi',
  'fr',
  'he',
  'hi',
  'hr',
  'hu',
  'hy',
  'id',
  'it',
  'ja',
  'ka',
  'kk',
  'ko',
  'lt',
  'lv',
  'ms',
  'nl',
  'no',
  'pl',
  'pt',
  'pt-BR',
  'ro',
  'ru',
  'sk',
  'sl',
  'sq',
  'sr',
  'sv',
  'ta',
  'th',
  'tr',
  'uk',
  'ur',
  'uz',
  'vi',
  'zh-Hans',
  'zh-Hant',
];

/**
 * @param {string} language
 * @returns {string} in this language, for example `Deutsch`
 */
export function getLanguageName(language) {
  let name = new Intl.DisplayNames([
    language,
    'en',
  ], {
    type: 'language',
  }).of(language);
  return name[0].toLocaleUpperCase(language) + name.slice(1);
}

/**
 * @param {string} [otherLanguage] - that has to be in the list too
 * @returns {Record<string, string>} names by languages, sorted by the names
 */
export function getLanguageOptions(otherLanguage) {
  let languages = [...new Set([
    ...LANGUAGES,
    ...otherLanguage ? [otherLanguage] : [],
  ])];
  return Object.fromEntries(languages.map((language) => [language, getLanguageName(language)]).sort(([, a], [, b]) => a.localeCompare(b, 'en')));
}
