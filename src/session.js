const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const encoder = new TextEncoder();

export function adminPassword(env = {}) {
	if (env.ADMIN_PASSWORD == null) return '';
	return String(env.ADMIN_PASSWORD).trim();
}

export function clientIp(request) {
	const raw = request.headers.get('CF-Connecting-IP')
		|| request.headers.get('X-Forwarded-For')
		|| '';
	const ip = raw.split(',')[0].trim();
	return /^[a-fA-F0-9:.]{1,64}$/.test(ip) ? ip : 'unknown';
}

export async function passwordMatches(input, expected) {
	if (!expected) return false;
	const given = String(input ?? '');
	if (!given || given.length > 200) return false;
	const [left, right] = await Promise.all([
		crypto.subtle.digest('SHA-256', encoder.encode(given)),
		crypto.subtle.digest('SHA-256', encoder.encode(expected))
	]);
	const a = new Uint8Array(left);
	const b = new Uint8Array(right);
	let diff = 0;
	for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
	return diff === 0;
}

export async function createSession(password, now = Date.now()) {
	const payloadBytes = encoder.encode(JSON.stringify({ exp: now + SESSION_TTL_MS }));
	const key = await hmacKey(password);
	const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, payloadBytes));
	return `${bytesToBase64Url(payloadBytes)}.${bytesToBase64Url(signature)}`;
}

export async function readSession(token, password, now = Date.now()) {
	if (!token || !password) return null;
	const parts = String(token).split('.');
	if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

	let payloadBytes;
	let signature;
	try {
		payloadBytes = base64UrlToBytes(parts[0]);
		signature = base64UrlToBytes(parts[1]);
	} catch {
		return null;
	}

	const key = await hmacKey(password);
	const ok = await crypto.subtle.verify('HMAC', key, signature, payloadBytes);
	if (!ok) return null;

	try {
		const payload = JSON.parse(new TextDecoder().decode(payloadBytes));
		if (!payload || typeof payload.exp !== 'number' || payload.exp <= now) return null;
		return payload;
	} catch {
		return null;
	}
}

export function readCookie(request, name) {
	const header = request.headers.get('Cookie') || '';
	for (const part of header.split(';')) {
		const text = part.trim();
		const eq = text.indexOf('=');
		if (eq === -1) continue;
		if (text.slice(0, eq) === name) {
			try {
				return decodeURIComponent(text.slice(eq + 1));
			} catch {
				return '';
			}
		}
	}
	return '';
}

export function sessionCookie(token, request, adminPath) {
	return `gateway_session=${encodeURIComponent(token)}; HttpOnly; Path=${adminPath || '/admin'}; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}${secureFlag(request)}`;
}

export function clearSessionCookie(request, adminPath) {
	return `gateway_session=; HttpOnly; Path=${adminPath || '/admin'}; SameSite=Lax; Max-Age=0${secureFlag(request)}`;
}

export async function loginBlocked(kv, ip) {
	return await failureCount(kv, ip) >= 8;
}

export async function markLoginFailure(kv, ip) {
	if (!kv || typeof kv.put !== 'function') return;
	const count = await failureCount(kv, ip);
	await kv.put(failureKey(ip), String(count + 1), { expirationTtl: 900 });
}

export async function clearLoginFailures(kv, ip) {
	if (!kv || typeof kv.delete !== 'function') return;
	await kv.delete(failureKey(ip));
}

function secureFlag(request) {
	return new URL(request.url).protocol === 'https:' ? '; Secure' : '';
}

async function hmacKey(password) {
	return crypto.subtle.importKey(
		'raw',
		encoder.encode(password),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign', 'verify']
	);
}

function bytesToBase64Url(bytes) {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(value) {
	const pad = (4 - (value.length % 4)) % 4;
	const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(pad);
	const binary = atob(base64);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

function failureKey(ip) {
	return `login-fail:${ip || 'unknown'}`;
}

async function failureCount(kv, ip) {
	if (!kv || typeof kv.get !== 'function') return 0;
	const value = await kv.get(failureKey(ip));
	const count = Number(value || 0);
	return Number.isFinite(count) ? count : 0;
}
