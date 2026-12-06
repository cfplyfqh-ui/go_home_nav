import assert from 'node:assert/strict';
import test from 'node:test';
import { isPlaceholderKvId, readKvId, writeKvId } from './ensure-kv.mjs';

const toml = `
[[kv_namespaces]]
binding = "GATEWAY_KV"
id = "00000000000000000000000000000000"
preview_id = "00000000000000000000000000000000"
`;

test('占位 KV id 会被替换，已有 id 会保留', () => {
	assert.equal(isPlaceholderKvId(readKvId(toml)), true);
	const next = writeKvId(toml, 'abc123abc123abc123abc123abc123ab');
	assert.equal(readKvId(next), 'abc123abc123abc123abc123abc123ab');
	assert.match(next, /preview_id = "abc123abc123abc123abc123abc123ab"/);
	assert.equal(isPlaceholderKvId(readKvId(next)), false);
	assert.throws(() => writeKvId(toml, 'not-an-id'), /32 位/);
});
