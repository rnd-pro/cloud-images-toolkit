import { WIDGET_TYPES } from '../../widgetTypes.js';

/** @type {import('./cit-view-bar.js').BarSource} */
export const WIDGETS_SOURCE = {
  pathFields: [
    'isWidgetOpen',
    'widgetName',
    'widgetStatus',
  ],
  getPath: ($) => [
    {
      name: 'Widgets',
      path: 'widgets',
    },
    ...$['^isWidgetOpen'] ? [
      {
        name: $['^widgetName'],
        path: '',
      },
    ] : [],
  ],
  getStatus: ($) => $['^isWidgetOpen'] ? $['^widgetStatus'] : '',
  getUpTitle: () => 'Back to the list',
  onPathClick: ($) => $['^isWidgetOpen'] && $['^onWidgetClose'](),
  onUp: ($) => $['^onWidgetClose'](),

  listTools: {
    queryName: 'widgetQuery',
    sortNames: {
      date: 'Date',
      name: 'Name',
      type: 'Type',
    },
    sortFields: [
      'widgetSortBy',
      'isWidgetSortReversed',
    ],
    filterFields: [
      'widgets',
      'widgetTypes',
    ],
    getFilterItems: ($) => {
      /** @type {Record<string, WidgetFile>} */
      let widgets = $['^widgets'];
      let types = Object.values(widgets).map(({ data }) => data?.imsType);
      return Object.entries(WIDGET_TYPES).map(([type, { name, icon }]) => ({
        value: type,
        name,
        mark: $['^widgetTypes'].includes(type) ? 'check' : icon,
        hint: types.filter((widgetType) => widgetType === type).length,
        hasLine: false,
      }));
    },
    onFilter: ($, value) => {
      let types = $['^widgetTypes'];
      $['^widgetTypes'] = types.includes(value) ? types.filter((type) => type !== value) : [...types, value];
    },
  },
};

export default WIDGETS_SOURCE;
