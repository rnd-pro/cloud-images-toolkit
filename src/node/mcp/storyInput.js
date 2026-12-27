import { isDeepStrictEqual } from 'util';
import { getSpotAxis, toAxisValue } from '../../iso/spotAxis.js';
import { createWaitingPlace, createSpotPlace, hasPlaceIn } from '../../iso/spotPlace.js';
import { joinRanges } from '../../iso/spotTimeline.js';
import { COMMON_FILES, createId } from '../../iso/storyFiles.js';

/** Without a place, a hotspot waits until the user moves it to its object */
const PLACE_FIELDS = [
  'x',
  'y',
  'positions',
  'ranges',
  'movement',
  'anchor',
];

/** IMS versions that attach hotspots to objects */
const ANCHOR_VERSIONS = {
  pano: '1.4.0',
  model: '1.4.0',
  map: '1.6.0',
};

const SAFE_PROTOCOLS = [
  'http:',
  'https:',
  'mailto:',
  'tel:',
];

const SHARE = {
  type: 'number',
  minimum: 0,
  maximum: 1,
};

const PLACE = {
  type: 'object',
  properties: {
    x: SHARE,
    y: SHARE,
  },
  required: ['x', 'y'],
  additionalProperties: false,
};

const SPOT = {
  type: 'object',
  properties: {
    id: {
      type: 'string',
      pattern: '^[\\w-]+$',
      description: 'Keep the ID of an existing hotspot. A new one gets it at saving.',
    },
    label: {
      type: 'string',
    },
    scene: {
      type: 'string',
      description: 'ID of the scene that it opens.',
    },
    url: {
      type: 'string',
      description: 'Web page that it opens instead of a scene.',
    },
    action: {
      type: 'string',
      description: 'Method of the widget that it calls instead, such as "togglePlay".',
    },
    color: {
      type: 'string',
    },
    x: {
      ...SHARE,
      description: 'Place in the picture, from 0 at the left to 1 at the right. In a panorama it is the place in its flat image.',
    },
    y: {
      ...SHARE,
      description: 'From 0 at the top to 1 at the bottom.',
    },
    positions: {
      type: 'object',
      additionalProperties: PLACE,
      minProperties: 1,
      description: 'Places in several states of the widget, instead of "x" and "y". The keys are the index of the image from 0 for "spinner" and "gallery", the slider from 0 to 100 for "diff", the seconds for "video" and "audio". Between them the hotspot moves. For an object in a spinner, 3 or more images make a full turn.',
    },
    ranges: {
      type: 'array',
      items: {
        type: 'array',
        items: {
          type: 'number',
          minimum: 0,
        },
        minItems: 2,
        maxItems: 2,
      },
      minItems: 1,
      description: 'When the hotspot is visible, [first, last] in the units of "positions". Without it a hotspot of a gallery belongs to the images of its positions, the others are always visible.',
    },
    movement: {
      type: 'string',
      enum: ['line'],
      description: 'In a spinner: straight between the positions, not a turn with the object.',
    },
    anchor: {
      type: 'object',
      description: 'Object that it stays on: {"yaw", "pitch"} in degrees in a panorama, {"lat", "lng"} on a map, {"point", "normal"} on a 3D model.',
    },
    emit: {
      type: 'string',
    },
    targetSrcData: {
      type: 'string',
    },
    targetHotspotsData: {
      type: 'string',
    },
  },
  additionalProperties: false,
};

export const SCENES_PROPERTY = {
  type: 'array',
  minItems: 1,
  maxItems: 200,
  description: 'All scenes of the story, the visitor starts with the first one.',
  items: {
    type: 'object',
    properties: {
      id: {
        type: 'string',
        pattern: '^[\\w-]+$',
        description: 'Short name for the links, such as "hall".',
      },
      name: {
        type: 'string',
        minLength: 1,
      },
      widget: {
        type: 'string',
        description: 'Hash from cit_widgets.',
      },
      spots: {
        type: 'array',
        items: SPOT,
      },
    },
    required: ['id', 'name', 'widget'],
  },
};

/** @type {(value: number) => number} */
let roundShare = (value) => Math.round(value * 10000) / 10000;

/** @param {Record<string, any>} spot */
let getPlace = (spot) => Object.fromEntries(PLACE_FIELDS.filter((name) => spot[name] !== undefined).map((name) => [name, spot[name]]));

/** @param {Record<string, any>} spot */
let withoutPlace = (spot) => Object.fromEntries(Object.entries(spot).filter(([name]) => !PLACE_FIELDS.includes(name) && name !== 'isUnplaced'));

/**
 * @param {StorySpot} spot
 * @returns {Partial<StorySpot>} the hotspot as agents see it and send it back
 */
export function getSpotInfo(spot) {
  return {
    ...withoutPlace(spot),
    ...!spot.isUnplaced && getPlace(spot),
  };
}

/** @param {string} url */
function isSafeUrl(url) {
  // Links inside of the site have no protocol
  let base = 'https://localhost';
  return URL.canParse(url, base) && SAFE_PROTOCOLS.includes(new URL(url, base).protocol);
}

/**
 * @param {Record<string, any>} input
 * @param {SpotAxis} axis
 * @param {WidgetData} data
 * @returns {Partial<StorySpot>}
 */
function createMovingPlace({ x, y, positions, ranges, movement, anchor }, axis, data) {
  if (anchor) {
    throw new Error(`a widget of the type "${data.imsType}" has no anchors, use "positions"`);
  }
  /** @param {string | number} state */
  let toValue = (state) => {
    let value = Number(state);
    if (!(value >= 0 && value <= axis.max)) {
      throw new Error(`"${state}" is not a state of the widget, they are from 0 to ${axis.max}`);
    }
    return toAxisValue(value, axis);
  };
  if (ranges?.some((/** @type {SpotRange} */ [start, end]) => start > end)) {
    throw new Error('a range has to start before its end');
  }
  let created = Object.entries(positions || {
    0: {
      x,
      y,
    },
  }).map(([state, place]) => createSpotPlace(axis, toValue(state), {
    x: roundShare(place.x),
    y: roundShare(place.y),
  }));
  let ownRanges = ranges?.map((/** @type {SpotRange} */ range) => range.map(toValue)) || created.flatMap((place) => place.ranges || []);
  let joined = ownRanges.length ? joinRanges(ownRanges, axis) : undefined;
  return {
    positions: Object.assign({}, ...created.map((place) => place.positions)),
    ...joined && {
      ranges: joined,
    },
    ...movement && {
      movement,
    },
  };
}

/**
 * @param {Record<string, any>} input
 * @param {WidgetData} data
 * @returns {Partial<StorySpot>}
 */
function createFixedPlace({ x, y, positions, ranges, movement, anchor }, data) {
  let { imsType, version, youtubeId } = data;
  if (positions || ranges || movement) {
    throw new Error(youtubeId
      ? 'the hotspots of a YouTube video are on its cover, not in the video, use "x" and "y"'
      : `a widget of the type "${imsType}" has no states, use "x" and "y"`);
  }
  if (!anchor && imsType !== 'pano') {
    return {
      x: roundShare(x),
      y: roundShare(y),
    };
  }
  let minVersion = ANCHOR_VERSIONS[imsType];
  if (minVersion && version && version.localeCompare(minVersion, 'en', {
    numeric: true,
  }) < 0) {
    throw new Error(`the widget has IMS ${version}, but only ${minVersion} and later attach hotspots to objects. Save the widget again with cit_save_widget, without the old "version" in its settings`);
  }
  let fields = anchor || {
    yaw: roundShare((x - .5) * 360),
    pitch: roundShare((.5 - y) * 180),
  };
  if (!hasPlaceIn({
    id: '',
    anchor: fields,
  }, data) || !Object.values(fields).flat().every(Number.isFinite)) {
    throw new Error(`the anchor is wrong for a widget of the type "${imsType}"`);
  }
  return {
    anchor: fields,
  };
}

/**
 * @param {Record<string, any>} input
 * @param {Object} scene
 * @param {WidgetData} [scene.data] - its widget can be deleted
 * @param {StorySpot[]} scene.spots - hotspots before this one
 * @param {StorySpot} [scene.oldSpot] - the same hotspot in the saved story
 * @returns {StorySpot}
 */
function createSpot(input, { data, spots, oldSpot }) {
  let common = /** @type {StorySpot} */ (withoutPlace(input));
  let place = getPlace(input);
  if (oldSpot && isDeepStrictEqual(place, getPlace(getSpotInfo(oldSpot)))) {
    return {
      ...common,
      ...getPlace(oldSpot),
      ...oldSpot.isUnplaced && {
        isUnplaced: true,
      },
    };
  }
  if (Object.hasOwn(place, 'x') !== Object.hasOwn(place, 'y')) {
    throw new Error('"x" and "y" are only used together');
  }
  if (!place.positions && !place.anchor && place.x === undefined) {
    if (place.ranges || place.movement) {
      throw new Error('"ranges" and "movement" need a place');
    }
    return {
      ...common,
      ...createWaitingPlace(spots, data),
    };
  }
  if (!data) {
    throw new Error('the scene has no widget, so the hotspot can not get a place');
  }
  let axis = getSpotAxis(data);
  let isAlwaysVisible = oldSpot?.positions && !oldSpot.ranges;
  return {
    ...common,
    ...axis ? createMovingPlace({
      ...isAlwaysVisible && {
        ranges: [[0, axis.max]],
      },
      ...place,
    }, axis, data) : createFixedPlace(place, data),
  };
}

/**
 * All mistakes are found at once, so the agent does not have to save the story many times
 * @param {{ name: string, scenes: Record<string, any>[] }} input
 * @param {Object} options
 * @param {Record<string, WidgetFile>} options.widgets
 * @param {Story} [options.oldStory]
 * @returns {Story}
 */
export function createStory({ name, scenes }, { widgets, oldStory }) {
  /** @type {string[]} */
  let errors = [];
  let ids = scenes.map(({ id }) => id);
  // Files of the scenes can be on a disk that does not see the case
  let usedNames = new Set(COMMON_FILES);
  ids.forEach((id) => {
    let fileName = id.toLowerCase();
    if (usedNames.has(fileName)) {
      errors.push(`The scene ID "${id}" is already used, choose another one`);
    }
    usedNames.add(fileName);
  });

  let result = scenes.map(({ id: sceneId, name: sceneName, widget, spots: inputs = [] }) => {
    let data = widgets[widget]?.data;
    let oldScene = oldStory?.scenes.find(({ id }) => id === sceneId);
    // A scene that has lost its widget can stay so
    if (!data && oldScene?.widget !== widget) {
      errors.push(`Scene "${sceneId}": there is no widget with the hash ${widget}`);
    }
    /** @type {StorySpot[]} */
    let spots = [];
    let usedIds = inputs.flatMap(({ id }) => id ?? []);
    if (new Set(usedIds).size < usedIds.length) {
      errors.push(`Scene "${sceneId}": two hotspots have the same ID`);
    }
    inputs.forEach((/** @type {Record<string, any>} */ input) => {
      let { scene, label = '', url } = input;
      let id = input.id ?? createId(scene || label, usedIds, 'spot');
      let oldSpot = oldScene?.widget === widget ? oldScene.spots.find((spot) => spot.id === id) : undefined;
      let title = `Scene "${sceneId}", hotspot "${label || id}"`;
      usedIds.push(id);
      if (scene !== undefined && (scene === sceneId || !ids.includes(scene))) {
        errors.push(`${title}: ${scene === sceneId ? 'it opens its own scene' : `there is no scene "${scene}"`}`);
      }
      if (url && !isSafeUrl(url)) {
        errors.push(`${title}: the address of the page is wrong`);
      }
      try {
        spots.push(createSpot({
          id,
          ...input,
        }, {
          data,
          spots,
          oldSpot,
        }));
      } catch (error) {
        errors.push(`${title}: ${error.message}`);
      }
    });
    return {
      id: sceneId,
      name: sceneName,
      widget,
      spots,
    };
  });

  if (!widgets[scenes[0].widget]?.data) {
    errors.push('The first scene has no widget, the story can not start with it');
  }
  if (errors.length) {
    throw new Error(`The story is not saved. ${errors.join('. ')}.`);
  }
  return {
    name,
    scenes: result,
  };
}

export default createStory;
