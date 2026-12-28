/**
 * @param {string} name
 * @param {any} lat
 * @param {any} lng
 * @returns {string[]}
 */
function getPlaceProblems(name, lat, lng) {
  return [
    ...(Number.isFinite(lat) && Math.abs(lat) <= 90 ? [] : [`${name}: the latitude has to be a number from -90 to 90, not ${JSON.stringify(lat)}`]),
    ...(Number.isFinite(lng) && Math.abs(lng) <= 180 ? [] : [`${name}: the longitude has to be a number from -180 to 180, not ${JSON.stringify(lng)}`]),
  ];
}

/**
 * The widget opens an empty map for wrong places without any message
 * @param {WidgetData} data - complete settings of a map widget
 * @returns {string[]}
 */
export function getMapProblems({ center, zoom, minZoom, maxZoom, markers }) {
  return [
    ...(center?.length === 2 ? getPlaceProblems('center', center[0], center[1]) : ['center: it has to be [latitude, longitude]']),
    ...(zoom >= minZoom && zoom <= maxZoom ? [] : [`zoom: it has to be from "minZoom" to "maxZoom", now from ${minZoom} to ${maxZoom}`]),
    ...(markers || []).flatMap((/** @type {any} */ marker, /** @type {number} */ index) => {
      return getPlaceProblems(`markers[${index}]`, marker?.lat, marker?.lng);
    }),
  ];
}

export default getMapProblems;
