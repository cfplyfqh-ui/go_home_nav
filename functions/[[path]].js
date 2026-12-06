import {
	CONFIG_KEY,
	configFromEnv,
	decodeImageDataUrl,
	isHttpUrl,
	loadConfig,
	normalizeAdminPath,
	storedConfig,
	validateConfigInput
} from '../src/config.js';
import { generateHtml } from '../src/page.js';
import { renderAdmin } from '../src/admin-page.js';
import {
	adminPassword,
	clearLoginFailures,
	clearSessionCookie,
	clientIp,
	createSession,
	loginBlocked,
	markLoginFailure,
	passwordMatches,
	readCookie,
	readSession,
	sessionCookie
} from '../src/session.js';

export async function onRequest(context) {
	return handleRequest(context.request, context.env || {});
}

export default {
	async fetch(request, env = {}) {
		return handleRequest(request, env || {});
	}
};

export async function handleRequest(request, env = {}) {
	const url = new URL(request.url);
	const adminPath = normalizeAdminPath(env.ADMIN_PATH);
	if (url.pathname === adminPath || url.pathname.startsWith(`${adminPath}/`)) {
		return handleAdmin(request, env, adminPath);
	}

	if (request.method === 'OPTIONS') {
		return new Response(null, { headers: corsHeaders() });
	}

	const config = await loadConfig(env);
	const path = url.pathname;
	if (path.toLowerCase() === '/ads.txt') {
		return text(config.ADS || '', 'text/plain;charset=UTF-8');
	}
	if (path.toLowerCase() === '/favicon.ico') {
		return faviconResponse(config.ICO);
	}
	if (request.method === 'HEAD') {
		return new Response(null, { headers: { 'content-type': 'text/html;charset=UTF-8', ...corsHeaders() } });
	}

	const userAgent = request.headers.get('user-agent') || '';
	if (isBot(userAgent)) {
		const origin = proxyOrigin(config);
		if (origin) {
			const proxied = await proxyToCDN(request, origin, path, url.search);
			if (proxied) return proxied;
		}
	}

	const html = generateHtml(config, path, url.search);
	return new Response(html, {
		headers: {
			'content-type': 'text/html;charset=UTF-8',
			'cache-control': 'no-store',
			...corsHeaders()
		}
	});
}

async function handleAdmin(request, env, adminPath) {
	try {
		const url = new URL(request.url);
		const path = url.pathname;
		const password = adminPassword(env);
		if (path === adminPath && request.method === 'GET') {
			const authed = await isAuthed(request, password);
			const config = authed ? await loadConfig(env) : null;
			return htmlResponse(renderAdmin({
				authed,
				passwordConfigured: Boolean(password),
				adminPath,
				config,
				kv: Boolean(env.GATEWAY_KV)
			}));
		}
		if (path === `${adminPath}/login` && request.method === 'POST') return await login(request, env, adminPath, password);
		if (path === `${adminPath}/logout` && request.method === 'POST') return logout(request, adminPath);
		if (path === `${adminPath}/api/config` && request.method === 'PUT') return await saveConfig(request, env, password);
		if (path === `${adminPath}/api/config` && request.method === 'DELETE') return await resetConfig(request, env, password);
		return json({ error: '找不到该接口' }, 404);
	} catch (error) {
		return json({ error: error.message || '请求失败' }, error.status || 500);
	}
}

async function login(request, env, adminPath, password) {
	assertSameOrigin(request);
	if (!password) {
		const error = new Error('尚未设置 ADMIN_PASSWORD');
		error.status = 503;
		throw error;
	}
	const ip = clientIp(request);
	if (await loginBlocked(env.GATEWAY_KV, ip)) {
		const error = new Error('尝试次数过多，请 15 分钟后再试');
		error.status = 429;
		throw error;
	}
	const body = await readJson(request);
	if (!await passwordMatches(body.password, password)) {
		await markLoginFailure(env.GATEWAY_KV, ip);
		const error = new Error('密码不正确');
		error.status = 401;
		throw error;
	}
	await clearLoginFailures(env.GATEWAY_KV, ip);
	const token = await createSession(password);
	return json({ ok: true }, 200, sessionCookie(token, request, adminPath));
}

function logout(request, adminPath) {
	assertSameOrigin(request);
	return json({ ok: true }, 200, clearSessionCookie(request, adminPath));
}

async function saveConfig(request, env, password) {
	assertSameOrigin(request);
	if (!await isAuthed(request, password)) {
		const error = new Error('请先登录');
		error.status = 401;
		throw error;
	}
	if (!env.GATEWAY_KV) {
		const error = new Error('未绑定 GATEWAY_KV，配置无法保存');
		error.status = 503;
		throw error;
	}
	const validated = validateConfigInput(await readJson(request));
	if (!validated.ok) {
		const error = new Error(validated.error);
		error.status = 400;
		throw error;
	}
	await env.GATEWAY_KV.put(CONFIG_KEY, JSON.stringify(storedConfig(validated.config)));
	return json({ ok: true });
}

async function resetConfig(request, env, password) {
	assertSameOrigin(request);
	if (!await isAuthed(request, password)) {
		const error = new Error('请先登录');
		error.status = 401;
		throw error;
	}
	if (!env.GATEWAY_KV) {
		const error = new Error('未绑定 GATEWAY_KV，配置无法恢复');
		error.status = 503;
		throw error;
	}
	await env.GATEWAY_KV.delete(CONFIG_KEY);
	return json({ ok: true, config: configFromEnv(env) });
}

async function isAuthed(request, password) {
	if (!password) return false;
	const token = readCookie(request, 'gateway_session');
	return Boolean(await readSession(token, password));
}

function assertSameOrigin(request) {
	const url = new URL(request.url);
	const origin = request.headers.get('Origin');
	if (origin && origin === url.origin) return;
	const referer = request.headers.get('Referer');
	if (!origin && referer) {
		try {
			if (new URL(referer).origin === url.origin) return;
		} catch {
			// 来源不合法时按跨站请求拒绝。
		}
	}
	const error = new Error('请求来源不正确');
	error.status = 403;
	throw error;
}

async function readJson(request) {
	const text = await request.text();
	if (text.length > 100000) {
		const error = new Error('内容过大');
		error.status = 413;
		throw error;
	}
	if (!text.trim()) return {};
	try {
		const body = JSON.parse(text);
		if (!body || typeof body !== 'object' || Array.isArray(body)) {
			const error = new Error('请求格式不正确');
			error.status = 400;
			throw error;
		}
		return body;
	} catch (error) {
		if (error.status) throw error;
		const parseError = new Error('请求格式不正确');
		parseError.status = 400;
		throw parseError;
	}
}

function json(body, status = 200, cookie = '') {
	const headers = new Headers({
		'content-type': 'application/json;charset=UTF-8',
		'cache-control': 'no-store',
		'x-content-type-options': 'nosniff'
	});
	if (cookie) headers.append('set-cookie', cookie);
	return new Response(JSON.stringify(body), { status, headers });
}

function htmlResponse(body) {
	return new Response(body, {
		headers: {
			'content-type': 'text/html;charset=UTF-8',
			'cache-control': 'no-store',
			'x-frame-options': 'DENY',
			'x-content-type-options': 'nosniff',
			'referrer-policy': 'no-referrer'
		}
	});
}

function text(body, contentType) {
	return new Response(body, {
		headers: {
			'content-type': contentType,
			'cache-control': 'no-store',
			...corsHeaders()
		}
	});
}

function faviconResponse(value) {
	if (!value) return new Response(null, { status: 204, headers: corsHeaders() });
	if (isHttpUrl(value)) return Response.redirect(value, 302);
	const image = decodeImageDataUrl(value);
	if (!image) return new Response(null, { status: 204, headers: corsHeaders() });
	return new Response(image.bytes, {
		headers: {
			'content-type': image.type,
			'cache-control': 'public, max-age=3600',
			...corsHeaders()
		}
	});
}

function corsHeaders() {
	return {
		'access-control-allow-origin': '*',
		'access-control-allow-methods': 'GET, HEAD, OPTIONS',
		'access-control-allow-headers': '*',
		'access-control-max-age': '86400'
	};
}

function isBot(userAgent) {
	return /bot|crawler|spider|crawling|googlebot|bingbot|yandexbot|baiduspider|duckduckbot|slurp|sogou|exabot|facebot|ia_archiver|linkedinbot|pinterestbot|twitterbot|discordbot|slackbot|whatsapp|facebookexternalhit|embedly|showyoubot|outbrain|pinterest|developers\.google\.com|bitlybot|skypeuripreview|nuzzel|quora|yahoo|semrush|mj12bot|ahrefsbot|dotbot|rogerbot|applebot|cloudflareworkers/i.test(userAgent);
}

function proxyOrigin(config) {
	if (config.BOT_PROXY) return config.BOT_PROXY;
	if (config.routes && config.routes[0]) return config.routes[0].url;
	return '';
}

async function proxyToCDN(request, origin, path, params) {
	try {
		const response = await fetch(origin + path + params, {
			method: 'GET',
			headers: {
				'user-agent': 'Mozilla/5.0 (compatible; BlogCDNBot/1.0)',
				'accept': request.headers.get('accept') || 'text/html',
				'accept-language': request.headers.get('accept-language') || 'zh-CN,zh;q=0.9,en;q=0.8'
			},
			redirect: 'follow'
		});
		const headers = new Headers();
		const contentType = response.headers.get('content-type');
		if (contentType) headers.set('content-type', contentType);
		return new Response(response.body, { status: response.status, headers });
	} catch {
		return null;
	}
}
