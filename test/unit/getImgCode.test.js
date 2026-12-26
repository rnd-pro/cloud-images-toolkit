import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getImgCode } from '../../src/iso/getImgCode.js';

const URL_TEMPLATE = 'https://example.com/{UID}/{VARIANT}';

describe('getImgCode', () => {
  it('uses only numeric variants in srcset and sizes', () => {
    let code = getImgCode('abc', URL_TEMPLATE, ['640', '320', 'max']);
    assert.ok(code.includes('srcset="https://example.com/abc/320 320w, https://example.com/abc/640 640w"'));
    assert.ok(code.includes('sizes="(max-width: 320px) 320px, (max-width: 640px) 640px"'));
    assert.ok(code.includes('src="https://example.com/abc/max"'));
  });

  it('uses the original size when the CDN has no named variants', () => {
    let code = getImgCode('abc', URL_TEMPLATE, ['320', 'max'], '', 'https://example.com/{UID}');
    assert.ok(code.includes('src="https://example.com/abc"'));
    assert.ok(code.includes('srcset="https://example.com/abc/320 320w"'));
  });

  it('works without numeric variants', () => {
    let code = getImgCode('abc', URL_TEMPLATE, ['public']);
    assert.ok(code.includes('src="https://example.com/abc/public"'));
    assert.ok(!code.includes('srcset'));
  });

  it('escapes the alt text', () => {
    let code = getImgCode('abc', URL_TEMPLATE, ['320'], 'A "quoted" & long text');
    assert.ok(code.includes('alt="A &quot;quoted&quot; &amp; long text"'));
  });
});
