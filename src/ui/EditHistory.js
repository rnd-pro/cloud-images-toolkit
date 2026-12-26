const STEP_TIME = 1000;

/**
 * Undo and redo. Quick changes of one field are one step
 * @template State
 */
export class EditHistory {

  /** @type {State[]} */
  #states = [];

  #index = 0;

  #field = '';

  #time = 0;

  get canUndo() {
    return this.#index > 0;
  }

  get canRedo() {
    return this.#index < this.#states.length - 1;
  }

  /** @param {State} state */
  reset(state) {
    this.#states = [state];
    this.#index = 0;
    this.#field = '';
  }

  /**
   * @param {State} state
   * @param {string} [field] - without it the change is always a new step
   * @param {boolean} [isDrag] - the pointer can stop for any time and move again
   */
  add(state, field = '', isDrag = false) {
    let isSameStep = field && field === this.#field && (isDrag || Date.now() - this.#time < STEP_TIME);
    this.#index += isSameStep ? 0 : 1;
    this.#states.splice(this.#index, Infinity, state);
    this.#field = field;
    this.#time = Date.now();
  }

  /**
   * @param {-1 | 1} direction
   * @returns {State}
   */
  step(direction) {
    this.#index = Math.max(0, Math.min(this.#states.length - 1, this.#index + direction));
    this.#field = '';
    return this.#states[this.#index];
  }
}

export default EditHistory;
