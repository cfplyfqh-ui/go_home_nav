import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { handleRequest } from '../functions/[[path]].js';

const port = Number(process.env.PORT || 8788);
const dataDir = new URL('../.data/', import.meta.url);
const storeFile = new URL('../.data/config.json', import.meta.url);
const env = { ...loadDevVars(), ...process.env };

function loadDevVars() {
	const file = new URL('../.dev.vars', import.meta.url);
	if (!existsSync(file)) return {};
	const values = {};
	for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;
		const eq = trimmed.indexOf('=');
		if (eq === -1) continue;
		values[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
	}
	return values;
}

function readStore() {
	if (!existsSync(storeFile)) return {};
	return JSON.parse(readFileSync(storeFile, 'utf8'));
}

function writeStore(data) {
	mkdirSync(dataDir, { recursive: true });
	writeFileSync(storeFile, JSON.stringify(data, null, 2));
}

const kv = {
	async get(key, type) {
		const data = readStore();
		if (!Object.prototype.hasOwnProperty.call(data, key)) return null;
		return type === 'json' ? JSON.parse(data[key]) : data[key];
	},
	async put(key, value) {
		const data = readStore();
		data[key] = String(value);
		writeStore(data);
	},
	async delete(key) {
		const data = readStore();
		delete data[key];
		writeStore(data);
	}
};

const server = createServer(async (req, res) => {
	try {
		const chunks = [];
		for await (const chunk of req) chunks.push(chunk);
		const body = Buffer.concat(chunks);
		const headers = new Headers();
		for (const [key, value] of Object.entries(req.headers)) {
			if (Array.isArray(value)) value.forEach((item) => headers.append(key, item));
			else if (value != null) headers.set(key, value);
		}
		const request = new Request(`http://${req.headers.host}${req.url}`, {
			method: req.method,
			headers,
			body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body
		});
		const response = await handleRequest(request, { ...env, GATEWAY_KV: kv });
		const payload = Buffer.from(await response.arrayBuffer());
		const out = {};
		response.headers.forEach((value, key) => {
			if (key !== 'set-cookie') out[key] = value;
		});
		const cookies = response.headers.getSetCookie();
		if (cookies.length) out['set-cookie'] = cookies;
		res.writeHead(response.status, out);
		res.end(payload);
	} catch (error) {
		if (res.headersSent) {
			res.end();
			return;
		}
		res.writeHead(500, { 'content-type': 'text/plain;charset=UTF-8' });
		res.end(error && error.stack ? error.stack : 'preview failed');
	}
});

server.listen(port, '127.0.0.1', () => {
	console.log(`preview http://127.0.0.1:${port}`);
	if (!env.ADMIN_PASSWORD) console.log('未设置 ADMIN_PASSWORD，后台不可登录');
});
