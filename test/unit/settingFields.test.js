import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getSetting, withConfigValue } from '../../src/ui/settingFields.js';

describe('Path of an own module in the settings', () => {
  let saved = /** @type {any} */ ({
    cdn: 'cloudflare',
    video: {
      service: './my-video.js',
      apiKeyPath: './MY_KEY',
      zone: 'files.example.com',
    },
  });

  it('a new path does not change the other values of the module', () => {
    let { video } = withConfigValue(saved, saved, 'video.service.module', './other.js');
    assert.deepEqual(video, {
      ...saved.video,
      service: './other.js',
    });
  });

  it('a path that is being typed is never a built-in service', () => {
    let profile = withConfigValue(saved, saved, 'cdn', './');
    ['', 'bunny', 'bunny.js'].forEach((text) => {
      profile = withConfigValue(profile, saved, 'cdn.module', text);
      assert.equal(profile.cdn, `./${text}`);
      assert.equal(getSetting('cdn', profile).value, './');
      assert.equal(getSetting('cdn.module', profile).isHidden, false);
    });
    ['../bunny.js', '/modules/bunny.js', 'C:\\modules\\bunny.js'].forEach((path) => {
      assert.equal(withConfigValue(profile, saved, 'cdn.module', path).cdn, path);
    });
  });

  it('the saved module returns after another choice', () => {
    let profile = withConfigValue(saved, saved, 'video.service', 'youtube');
    assert.equal(getSetting('video.service.module', profile).isHidden, true);
    assert.equal(profile.video.apiKeyPath, undefined);
    assert.deepEqual(withConfigValue(profile, saved, 'video.service', './'), saved);
  });
});
