const NO_CONNECTION = 'No connection to the CIT server.';

/** The old server is stopped faster, so it is not taken for the new one */
const RESTART_DELAY = 800;

/** Longer than a usual start */
const RESTART_LIMIT = 15000;

export class WsClient {

  static #lastId = 0;

  /**
   * Commands that are not finished, by their numbers
   * @type {Map<number, PromiseWithResolvers<any>>}
   */
  static #requests = new Map();

  /**
   * All callers share one connection, also while it is being opened
   * @returns {Promise<void>}
   */
  static connect() {
    this.connection ??= this.#open();
    return this.connection;
  }

  /** @returns {Promise<void>} */
  static #open() {
    this.ws = new WebSocket(`ws://${window.location.host}`);
    let connectionTimeout = window.setTimeout(() => {
      console.log('WS connection timeout');
      this.ws.close();
    }, 5000);

    this.ws.onmessage = ({data}) => {
      try {
        let wsm = JSON.parse(data);
        if (wsm.cmd === 'UPDATE') {
          this.updateCallbacks?.forEach(cb => cb());
        } else if (wsm.cmd === 'UPDATE_IMS') {
          this.updateImsCallbacks?.forEach(cb => cb());
        } else if (wsm.cmd === 'UPDATE_AI') {
          this.updateAiCallbacks?.forEach(cb => cb());
        } else if (wsm.cmd === 'TEXT') {
          this.textCallbacks?.forEach(cb => cb(wsm.data));
        } else if (wsm.cmd === 'ACTIVITY') {
          this.activityCallbacks?.forEach(cb => cb(wsm.data));
        } else if (wsm.cmd === 'CHECK') {
          this.checkCallbacks?.forEach(cb => cb(wsm.data));
        } else if (wsm.cmd === 'RESULT') {
          this.#finish(wsm.data);
        } else if (wsm.cmd === 'RELOAD') {
          this.#reload(wsm.data);
        }
      } catch (err) {
        console.error('Failed to parse WS message', err);
      }
    };

    return /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
      this.ws.onopen = () => {
        window.clearTimeout(connectionTimeout);
        this.statusCallbacks?.forEach(cb => cb('connected'));
        this.ws.send('"HELLO FROM CIT-UI"');
        resolve();
      };
      this.ws.onclose = () => {
        window.clearTimeout(connectionTimeout);
        console.log('🔴 WS connection closed');
        this.statusCallbacks?.forEach(cb => cb('disconnected'));
        this.ws = null;
        this.connection = null;
        reject(new Error(NO_CONNECTION));
        this.#requests.forEach((request) => request.reject(new Error(NO_CONNECTION)));
        this.#requests.clear();

        // Auto-reconnect with 2s delay
        setTimeout(() => {
          if (!this.connection) {
            this.statusCallbacks?.forEach(cb => cb('connecting'));
            this.connect().catch(() => {});
          }
        }, 2000);
      };
      this.ws.onerror = (err) => {
        console.error('WS Error', err);
        // Let onclose handle the reconnect
      };
    }));
  }

  /**
   * Waits for the restarted server
   * @param {{ port?: number } | null} data - the port can be another one after a change of the settings
   */
  static async #reload(data) {
    let url = new URL(window.location.href);
    if (data?.port) {
      url.port = String(data.port);
    }
    let isReady = false;
    window.setTimeout(() => {
      this.textCallbacks?.forEach((cb) => cb('🔴 CIT does not answer after the restart. Look at its terminal window.'));
    }, RESTART_LIMIT);
    while (!isReady) {
      await new Promise((resolve) => setTimeout(resolve, RESTART_DELAY));
      isReady = await window.fetch(new URL('/status.json', url), {
        // Another port is another site for the browser
        mode: 'no-cors',
      }).then(() => true, () => false);
    }
    if (url.href === window.location.href) {
      window.location.reload();
    } else {
      window.location.href = url.href;
    }
  }

  /**
   * @param {(status: 'connected' | 'disconnected' | 'connecting') => void} cb 
   */
  static onStatus(cb) {
    if (!this.statusCallbacks) {
      this.statusCallbacks = [];
    }
    this.statusCallbacks.push(cb);
  }

  /** @param {WsMsg} msg */
  static async send(msg) {
    await this.connect();
    this.ws.send(JSON.stringify(msg));
  }

  /**
   * @param {WsCmdType} cmd
   * @param {any} data
   * @returns {Promise<any>} the result, when the command is finished
   */
  static async request(cmd, data) {
    await this.connect();
    let id = ++this.#lastId;
    let request = Promise.withResolvers();
    this.#requests.set(id, request);
    this.ws.send(JSON.stringify({
      cmd,
      id,
      data,
    }));
    return request.promise;
  }

  /** @param {{ id?: number, data?: any, error?: string }} result */
  static #finish({ id, data, error }) {
    let request = this.#requests.get(id);
    this.#requests.delete(id);
    if (error) {
      request?.reject(new Error(error));
    } else {
      request?.resolve(data);
    }
  }

  static onUpdate(cb) {
    if (!this.updateCallbacks) {
      this.updateCallbacks = [];
    }
    this.updateCallbacks.push(cb);
  }

  static onUpdateIms(cb) {
    if (!this.updateImsCallbacks) {
      this.updateImsCallbacks = [];
    }
    this.updateImsCallbacks.push(cb);
  }

  /** @param {() => void} cb */
  static onUpdateAi(cb) {
    if (!this.updateAiCallbacks) {
      this.updateAiCallbacks = [];
    }
    this.updateAiCallbacks.push(cb);
  }

  static onText(cb) {
    if (!this.textCallbacks) {
      this.textCallbacks = [];
    }
    this.textCallbacks.push(cb);
  }

  /** @param {(update: ActivityUpdate & { collectionIndex: CollectionId }) => void} cb */
  static onActivity(cb) {
    if (!this.activityCallbacks) {
      this.activityCallbacks = [];
    }
    this.activityCallbacks.push(cb);
  }

  /** @param {(progress: { collectionIndex: number, done: number, total: number }) => void} cb */
  static onCheck(cb) {
    if (!this.checkCallbacks) {
      this.checkCallbacks = [];
    }
    this.checkCallbacks.push(cb);
  }

  static close() {
    this.ws.close();
    this.updateCallbacks = null;
    this.textCallbacks = null;
  }
}

export default WsClient;