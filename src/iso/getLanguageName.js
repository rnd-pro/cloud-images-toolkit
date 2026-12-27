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

export default getLanguageName;
