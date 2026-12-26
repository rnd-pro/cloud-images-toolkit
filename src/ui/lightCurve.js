/** Brightness levels of a picture with 8 bits */
const LEVELS = 256;

/**
 * Less contrast would make black grey, so it is only added
 * @type {Record<string, [number, number]>}
 */
const AUTO_LIMITS = {
  brightness: [-60, 60],
  contrast: [0, 60],
  highlights: [-60, 60],
  shadows: [-60, 60],
};

const AUTO_NAMES = Object.keys(AUTO_LIMITS);

/**
 * Where the levels of a balanced photo are: a share of the pixels that are darker, and the limits for its level
 * @type {[number, [number, number]][]}
 */
const BALANCE = [
  [.01, [0, .04]],
  [.1, [.06, .3]],
  [.5, [.4, .55]],
  [.9, [.7, .93]],
  [.99, [.95, 1]],
];

/** A larger one keeps the picture closer to the original */
const CHANGE_COST = .004;

/**
 * Black stays black, and the middle and light tones change less and less
 * @param {number} level - from 0 to 1
 * @param {number} amount - from -1 to 1
 */
let changeShadows = (level, amount) => level + (level ** (2 ** -amount) - level) * (1 - level) ** 2;

/**
 * @param {number} level
 * @param {number} amount
 */
function changeContrast(level, amount) {
  if (amount < 0) {
    return .5 + (level - .5) * (1 + amount * .7);
  }
  let power = 2 ** amount;
  return level < .5 ? (level * 2) ** power / 2 : 1 - ((1 - level) * 2) ** power / 2;
}

/**
 * @param {number} level - from 0 to 1
 * @param {ImageLight} light
 * @returns {number}
 */
export function changeLevel(level, { brightness = 0, contrast = 0, highlights = 0, shadows = 0 }) {
  let result = changeShadows(level, shadows / 100);
  result = 1 - changeShadows(1 - result, -highlights / 100);
  result **= 2 ** (-brightness / 100);
  return Math.max(0, Math.min(1, changeContrast(result, contrast / 100)));
}

/**
 * @param {ImageLight} light
 * @returns {Float32Array} new level for each level
 */
export let getLightCurve = (light) => Float32Array.from({
  length: LEVELS,
}, (_, index) => changeLevel(index / (LEVELS - 1), light));

/**
 * @param {ArrayLike<number>} histogram - number of pixels for each level
 * @param {number} share
 * @returns {number} level that this share of the pixels does not exceed, from 0 to 1
 */
function getLevel(histogram, share) {
  let total = Array.from(histogram).reduce((sum, count) => sum + count, 0);
  let sum = 0;
  let index = Array.from(histogram).findIndex((count) => {
    sum += count;
    return sum >= total * share;
  });
  return Math.max(0, index) / (histogram.length - 1);
}

/**
 * The smallest change that gives the levels of a balanced photo
 * @param {ArrayLike<number>} histogram - of the picture without light settings
 * @returns {ImageLight}
 */
export function getAutoLight(histogram) {
  let levels = BALANCE.map(([share]) => getLevel(histogram, share));
  let getCost = (/** @type {ImageLight} */ light) => {
    let distance = BALANCE.reduce((sum, [, [min, max]], index) => {
      let level = changeLevel(levels[index], light);
      return sum + Math.max(min - level, level - max, 0) ** 2;
    }, 0);
    return distance + AUTO_NAMES.reduce((sum, name) => sum + (light[name] / 100) ** 2, 0) * CHANGE_COST;
  };

  /** @type {ImageLight} */
  let light = Object.fromEntries(AUTO_NAMES.map((name) => [name, 0]));
  let cost = getCost(light);
  for (let step of [10, 1]) {
    let isBetter = true;
    while (isBetter) {
      let [best] = AUTO_NAMES.flatMap((name) => [-step, step].map((change) => ({
        ...light,
        [name]: Math.max(AUTO_LIMITS[name][0], Math.min(AUTO_LIMITS[name][1], light[name] + change)),
      }))).sort((a, b) => getCost(a) - getCost(b));
      isBetter = getCost(best) < cost;
      if (isBetter) {
        light = best;
        cost = getCost(best);
      }
    }
  }
  return light;
}
