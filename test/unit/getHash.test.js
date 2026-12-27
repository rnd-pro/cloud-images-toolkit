import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getHash } from '../../src/iso/getHash.js';

test('saved widgets keep their file names', async () => {
  assert.equal(await getHash('{"imsType":"spinner","alt":"Насос ü"}'), '1d3b117c3c89435da1567f89ccffc020670a35b0');
});
