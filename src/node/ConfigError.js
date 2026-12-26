/** A wrong value in the config. The dashboard shows the reasons next to the fields */
export class ConfigError extends Error {

  /**
   * @param {string} message
   * @param {Record<string, string>} fields - reasons by the names of the fields
   */
  constructor(message, fields) {
    super(message);
    this.fields = fields;
  }

  /**
   * @param {string[]} fields
   * @param {string} [names] - if the message needs other names
   */
  static missing(fields, names = fields.join(', ')) {
    return new ConfigError(
      `Missing required fields in cit-config.json: ${names}`,
      Object.fromEntries(fields.map((field) => [field, 'This field is required'])),
    );
  }

  /**
   * @template T
   * @param {string} field
   * @param {() => T | Promise<T>} run
   * @returns {Promise<T>}
   */
  static async check(field, run) {
    try {
      return await run();
    } catch (error) {
      throw new ConfigError(error.message, error.fields || {
        [field]: error.message,
      });
    }
  }
}

export default ConfigError;
