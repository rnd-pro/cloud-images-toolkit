import { getProblems, getProblemsCount } from './problemGroups.js';

/**
 * Shows the result of the check in a right panel
 * @param {any} $ - state of the panel
 */
export function showReport($) {
  /** @type {CollectionReport | null} */
  let report = $['^report'];
  $.caption = 'Problems';
  $.subject = report ? String(getProblemsCount(report)) : '';
  $.facts = report ? [
    [report.service ? 'Videos' : 'Images', report.imagesCount],
    ['Without a local file', report.withoutLocalFile],
    ...Object.entries(getProblems(report)).map(([id, { name }]) => [name, report[id].length]),
  ].map(([name, count]) => ({
    name,
    text: String(count),
    value: '',
  })) : [];
  $.canCheck = Boolean(report) && !$['^checkProgress'];
}

export default showReport;
