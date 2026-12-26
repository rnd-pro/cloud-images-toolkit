export class WsClient {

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
        } else if (wsm.cmd === 'TEXT') {
          this.textCallbacks?.forEach(cb => cb(wsm.data));
        } else if (wsm.cmd === 'ACTIVITY') {
          this.activityCallbacks?.forEach(cb => cb(wsm.data));
        } else if (wsm.cmd === 'RELOAD') {
          setTimeout(() => {
            window.location.reload();
          }, 1500);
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
        reject(new Error('WS connection closed'));
        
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

  static onText(cb) {
    if (!this.textCallbacks) {
      this.textCallbacks = [];
    }
    this.textCallbacks.push(cb);
  }

  /** @param {(update: ActivityUpdate & { collectionIndex: number }) => void} cb */
  static onActivity(cb) {
    if (!this.activityCallbacks) {
      this.activityCallbacks = [];
    }
    this.activityCallbacks.push(cb);
  }

  static close() {
    this.ws.close();
    this.updateCallbacks = null;
    this.textCallbacks = null;
  }
}

export default WsClient;