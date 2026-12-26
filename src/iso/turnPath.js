/** @typedef {{ value: number, x: number, y: number }} SpotPosition */

/** An object that turns goes along an ellipse, more positions also show the perspective */
const ELLIPSE_TERMS = 3;
const PERSPECTIVE_TERMS = 5;

/** Without it a few positions close to each other make a path that goes far out of the picture */
const DAMPING = .01;

/**
 * @param {number} value
 * @param {number} count
 * @param {number} length
 * @returns {number[]} 1, cos a, sin a, cos 2a, sin 2a
 */
function getTerms(value, count, length) {
  let angle = 2 * Math.PI * value / count;
  return [1, Math.cos(angle), Math.sin(angle), Math.cos(2 * angle), Math.sin(2 * angle)].slice(0, length);
}

/**
 * Linear equations with a positive definite matrix
 * @param {number[][]} matrix
 * @param {number[]} values
 * @returns {number[]}
 */
function solve(matrix, values) {
  let rows = matrix.map((row, index) => [...row, values[index]]);
  rows.forEach((pivot, index) => {
    rows.forEach((row, rowIndex) => {
      let factor = row[index] / pivot[index];
      if (rowIndex !== index) {
        row.forEach((_, column) => {
          row[column] -= factor * pivot[column];
        });
      }
    });
  });
  return rows.map((row, index) => row.at(-1) / row[index]);
}

/**
 * The nearest smooth turn, it can miss the positions a little
 * @param {SpotPosition[]} positions
 * @param {number} count
 * @param {'x' | 'y'} side
 * @returns {(value: number) => number}
 */
function getSmoothTurn(positions, count, side) {
  let length = positions.length < PERSPECTIVE_TERMS ? ELLIPSE_TERMS : PERSPECTIVE_TERMS;
  let samples = positions.map(({ value }) => getTerms(value, count, length));
  let indexes = [...Array(length).keys()];
  let matrix = indexes.map((row) => indexes.map((column) => {
    let damping = row === column && row ? DAMPING * Math.ceil(row / 2) ** 2 : 0;
    return samples.reduce((sum, terms) => sum + terms[row] * terms[column], damping);
  }));
  let values = indexes.map((row) => samples.reduce((sum, terms, index) => sum + terms[row] * positions[index][side], 0));
  let factors = solve(matrix, values);
  return (value) => getTerms(value, count, length).reduce((sum, term, index) => sum + term * factors[index], 0);
}

/**
 * Path of a point on an object that makes a full turn
 * @param {SpotPosition[]} positions - sorted, the path goes through all of them
 * @param {number} count - images of the turn
 * @returns {(value: number) => { x: number, y: number }}
 */
export function createTurnPath(positions, count) {
  /** @param {'x' | 'y'} side */
  let createSide = (side) => {
    let getSmooth = getSmoothTurn(positions, count, side);
    let misses = positions.map((position) => position[side] - getSmooth(position.value));
    return (/** @type {number} */ value) => {
      let after = positions.findIndex((position) => position.value > value);
      let next = Math.max(0, after);
      let last = (next || positions.length) - 1;
      let start = positions[last].value;
      let way = (positions[next].value - start + count) % count;
      let part = ((value - start + count) % count) / way;
      return getSmooth(value) + misses[last] + (misses[next] - misses[last]) * part;
    };
  };
  let getX = createSide('x');
  let getY = createSide('y');
  return (value) => ({
    x: getX(value),
    y: getY(value),
  });
}

export default createTurnPath;
