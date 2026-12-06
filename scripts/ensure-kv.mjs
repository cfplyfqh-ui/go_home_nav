import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const tomlPath = new URL('../wrangler.toml', import.meta.url);

export function readKvId(toml) {
	const match = String(toml).match(/^id\s*=\s*"([^"]*)"/m);
	return match ? match[1] : '';
}

export function isPlaceholderKvId(id) {
	return !id || /^0+$/.test(id);
}

export function writeKvId(toml, id) {
	if (!/^[a-f0-9]{32}$/i.test(id)) {
		throw new Error('KV id 必须是 32 位十六进制');
	}
	let next = String(toml);
	if (!/^id\s*=\s*"[^"]*"/m.test(next) || !/^preview_id\s*=\s*"[^"]*"/m.test(next)) {
		throw new Error('wrangler.toml 缺少 KV id 或 preview_id');
	}
	next = next.replace(/^id\s*=\s*"[^"]*"/m, `id = "${id}"`);
	next = next.replace(/^preview_id\s*=\s*"[^"]*"/m, `preview_id = "${id}"`);
	return next;
}

async function main() {
	const token = process.env.CLOUDFLARE_API_TOKEN || '';
	const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || '';
	if (!token || !accountId) {
		throw new Error('缺少 CLOUDFLARE_API_TOKEN 或 CLOUDFLARE_ACCOUNT_ID');
	}

	const toml = readFileSync(tomlPath, 'utf8');
	const current = readKvId(toml);
	if (!isPlaceholderKvId(current)) {
		console.log(`使用 wrangler.toml 里已有的 KV：${current}`);
		return;
	}

	const namespace = await findOrCreateNamespace(accountId, token);
	writeFileSync(tomlPath, writeKvId(toml, namespace.id));
	console.log(`KV 命名空间 ${namespace.title}：${namespace.id}`);
}

async function findOrCreateNamespace(accountId, token) {
	const namespaces = await listNamespaces(accountId, token);
	const existing = namespaces.find((item) => item.title === 'GATEWAY_KV');
	if (existing) return existing;

	return cloudflare(accountId, token, '/storage/kv/namespaces', {
		method: 'POST',
		body: JSON.stringify({ title: 'GATEWAY_KV' })
	});
}

async function listNamespaces(accountId, token) {
	const namespaces = [];
	for (let page = 1; page <= 10; page += 1) {
		const result = await cloudflare(accountId, token, `/storage/kv/namespaces?per_page=50&page=${page}`);
		const batch = Array.isArray(result) ? result : [];
		namespaces.push(...batch);
		if (batch.length < 50) break;
	}
	return namespaces;
}

async function cloudflare(accountId, token, path, options = {}) {
	const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`, {
		...options,
		headers: {
			Authorization: `Bearer ${token}`,
			'Content-Type': 'application/json'
		}
	});
	const data = await response.json().catch(() => ({}));
	if (!response.ok || data.success === false) {
		const message = Array.isArray(data.errors) && data.errors.length
			? data.errors.map((error) => error.message).join('；')
			: `Cloudflare API ${response.status}`;
		throw new Error(message);
	}
	return data.result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	main().catch((error) => {
		console.error(error.message || error);
		process.exit(1);
	});
}
