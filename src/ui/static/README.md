# Static files of the dashboard

`page.html` shows a widget or a story in a new tab. The dashboard creates the page as a `blob:` address, but YouTube does not play videos on such pages, so this file loads it into a page with a normal address.

`icons.woff2` is a part of [Material Symbols Outlined](https://developers.google.com/fonts/docs/material_symbols), licensed under Apache-2.0 in `ICONS_LICENSE.txt`. It contains only the icons that the dashboard uses, so an icon that is not in the file is shown as its name.

To add an icon, request a new file with all used names, sorted alphabetically, and replace `icons.woff2`:

```
https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,300,0,0&icon_names=<NAMES_SEPARATED_BY_COMMAS>
```

The response is CSS. The font file is at the address in its `src`. Open the address in a current browser, because old browsers get another format.

Names: `icon('...')` calls in `src/ui`, the icon lists in `aiItems.js`, `widgetTypes.js`, `widgetItems.js`, `storyItems.js` and `cit-left-panel`, the icons that change with the state in `cit-activity`, `cit-app-shell`, `cit-folder-tree`, `cit-image-grid`, `cit-left-panel`, `cit-messages`, `cit-problems`, `cit-scene-list`, `cit-settings`, `cit-spot-timeline`, `cit-timeline`, `cit-video-line`, `deleteQuestions.js` and `problemGroups.js`, the icons and marks of `cit-menu` in `cit-view-bar` and `cit-collection-menu`, and `content` in the CSS of `cit-tile`, `cit-view-bar` and `src/ui/styles`.
