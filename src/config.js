export const CONFIG_KEY = 'site-config';

export const DEFAULT_CONFIG = {
	URLS: [],
	ROUTE_MODE: 'first',
	KEEP_PATH: true,
	JUMP_DELAY: 3000,
	CHECK_TIMEOUT: 3000,
	BOT_PROXY: '',
	ADS: '',
	ICO: '',
	PNG: '',
	IMG: [],
	BEIAN: '由 <a href="https://github.com/yyhhkya/Blog-CDN-Gateway" target="_blank" rel="noopener noreferrer">Blog-CDN-Gateway</a> 改版',
	TITLE: '智能线路',
	NAME: '线路导航',
	INAPP_GUIDE: true,
	EXTERNAL_URL: 'https://cfdl.cc',
	HINT: '点线路卡片会在新窗口打开该网址，测速失败时也可以直接点。'
};

const LIMITS = {
	routes: 20,
	images: 8,
	name: 40,
	title: 80,
	siteName: 40,
	beian: 2000,
	hint: 200,
	ads: 4000,
	jumpDelay: [0, 30000],
	checkTimeout: [800, 10000]
};

export function normalizeAdminPath(value) {
	const raw = String(value || '/admin').trim() || '/admin';
	if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('..') || raw.includes('?') || raw.includes('#')) {
		return '/admin';
	}
	const path = raw.replace(/\/+$/, '') || '/admin';
	if (path === '/ads.txt' || path === '/favicon.ico') return '/admin';
	return path;
}

export function sanitizeFooter(html) {
	return String(html || '')
		.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
		.replace(/<script[\s\S]*$/gi, '')
		.replace(/\son\w+\s*=\s*(['"]).*?\1/gi, '')
		.replace(/\son\w+\s*=\s*[^\s>]+/gi, '')
		.replace(/javascript:/gi, '')
		.slice(0, LIMITS.beian);
}

const ICON_BYTES = 512 * 1024;
const IMAGE_DATA_URL = /^data:image\/(png|jpeg|gif|webp|x-icon|vnd\.microsoft\.icon);base64,([a-zA-Z0-9+/]+={0,2})$/;

export function isHttpUrl(value) {
	const text = String(value || '').trim();
	if (!text || /[\s<>"'`]/.test(text)) return false;
	try {
		const url = new URL(text);
		return url.protocol === 'http:' || url.protocol === 'https:';
	} catch {
		return false;
	}
}

export function isImageDataUrl(value, maxBytes = ICON_BYTES) {
	const match = IMAGE_DATA_URL.exec(String(value || '').trim());
	if (!match) return false;
	const payload = match[2];
	const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
	const bytes = Math.floor(payload.length * 3 / 4) - padding;
	return bytes > 0 && bytes <= maxBytes;
}

export function isIconValue(value) {
	return isHttpUrl(value) || isImageDataUrl(value);
}

export function decodeImageDataUrl(value) {
	const text = String(value || '').trim();
	if (!isImageDataUrl(text)) return null;
	const match = IMAGE_DATA_URL.exec(text);
	const binary = atob(match[2]);
	const bytes = new Uint8Array(binary.length);
	for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
	return { type: `image/${match[1]}`, bytes };
}

export function escapeHtml(value) {
	return String(value ?? '').replace(/[&<>"']/g, (char) => ({
		'&': '&amp;',
		'<': '&lt;',
		'>': '&gt;',
		'"': '&quot;',
		"'": '&#39;'
	}[char]));
}

export function jsonForScript(value) {
	return JSON.stringify(value)
		.replace(/</g, '\\u003c')
		.replace(/>/g, '\\u003e')
		.replace(/&/g, '\\u0026');
}

export function joinTarget(url, path, params, keepPath) {
	if (!keepPath) return String(url || '');
	return String(url || '') + (path || '') + (params || '');
}

export function pickBest(results) {
	const ok = (results || []).filter((item) => item && item.ok);
	if (!ok.length) return null;
	return ok.slice().sort((a, b) => a.latency - b.latency || a.index - b.index)[0];
}

export function configFromEnv(env = {}) {
	return normalizeConfig({
		URLS: readEnv(env, ['URLS', 'URL'], DEFAULT_CONFIG.URLS),
		ROUTE_MODE: readEnv(env, 'ROUTE_MODE', DEFAULT_CONFIG.ROUTE_MODE),
		KEEP_PATH: readEnv(env, 'KEEP_PATH', DEFAULT_CONFIG.KEEP_PATH),
		JUMP_DELAY: readEnv(env, 'JUMP_DELAY', DEFAULT_CONFIG.JUMP_DELAY),
		CHECK_TIMEOUT: readEnv(env, 'CHECK_TIMEOUT', DEFAULT_CONFIG.CHECK_TIMEOUT),
		BOT_PROXY: readEnv(env, 'BOT_PROXY', DEFAULT_CONFIG.BOT_PROXY),
		ADS: readEnv(env, 'ADS', DEFAULT_CONFIG.ADS),
		ICO: readEnv(env, 'ICO', DEFAULT_CONFIG.ICO),
		PNG: readEnv(env, 'PNG', DEFAULT_CONFIG.PNG),
		IMG: readEnv(env, 'IMG', DEFAULT_CONFIG.IMG),
		BEIAN: readEnv(env, 'BEIAN', DEFAULT_CONFIG.BEIAN),
		TITLE: readEnv(env, 'TITLE', DEFAULT_CONFIG.TITLE),
		NAME: readEnv(env, 'NAME', DEFAULT_CONFIG.NAME),
		INAPP_GUIDE: readEnv(env, 'INAPP_GUIDE', DEFAULT_CONFIG.INAPP_GUIDE),
		EXTERNAL_URL: readEnv(env, 'EXTERNAL_URL', DEFAULT_CONFIG.EXTERNAL_URL),
		HINT: readEnv(env, 'HINT', DEFAULT_CONFIG.HINT)
	}, { fallbackRoutes: false });
}

export async function loadConfig(env = {}) {
	const fallback = configFromEnv(env);
	const kv = env.GATEWAY_KV;
	if (!kv || typeof kv.get !== 'function') return { ...fallback, source: 'env' };

	try {
		const stored = await kv.get(CONFIG_KEY, 'json');
		if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
			return { ...fallback, source: 'env' };
		}
		const config = normalizeConfig(stored, { fallbackRoutes: false });
		if (!config.URLS.length && fallback.URLS.length) return { ...fallback, source: 'env' };
		return { ...config, source: 'kv' };
	} catch {
		return { ...fallback, source: 'env' };
	}
}

export function validateConfigInput(input) {
	const source = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
	const errors = [];

	if (source.ROUTE_MODE != null && source.ROUTE_MODE !== '' && source.ROUTE_MODE !== 'first' && source.ROUTE_MODE !== 'best') {
		errors.push('跳转策略只能是首个可用或全部测完后择优');
	}
	if (source.JUMP_DELAY != null && source.JUMP_DELAY !== '' && !inRange(source.JUMP_DELAY, LIMITS.jumpDelay[0], LIMITS.jumpDelay[1])) {
		errors.push('跳转延迟需在 0 到 30000 毫秒之间');
	}
	if (source.CHECK_TIMEOUT != null && source.CHECK_TIMEOUT !== '' && !inRange(source.CHECK_TIMEOUT, LIMITS.checkTimeout[0], LIMITS.checkTimeout[1])) {
		errors.push('测速超时需在 800 到 10000 毫秒之间');
	}

	const routes = readRoutes(source);
	if (!routes.length) errors.push('至少添加一条线路');
	if (routes.length > LIMITS.routes) errors.push(`最多 ${LIMITS.routes} 条线路`);
	routes.forEach((route, index) => {
		if (!isHttpUrl(route.url)) errors.push(`第 ${index + 1} 条线路需要 http 或 https 地址`);
	});

	for (const [label, value] of [['图标', source.ICO], ['Logo', source.PNG]]) {
		if (value != null && String(value).trim() && !isIconValue(value)) {
			errors.push(`${label}请填写 http 或 https 地址，或上传 512KB 以内的 png、jpg、gif、webp、ico`);
		}
	}
	if (source.BOT_PROXY != null && String(source.BOT_PROXY).trim() && !isHttpUrl(source.BOT_PROXY)) {
		errors.push('爬虫反代需要 http 或 https 地址');
	}
	if (source.EXTERNAL_URL != null && String(source.EXTERNAL_URL).trim() && !isHttpUrl(source.EXTERNAL_URL)) {
		errors.push('外部打开网址需要 http 或 https 地址');
	}
	readList(source.IMG, LIMITS.images).forEach((url, index) => {
		if (!isHttpUrl(url)) errors.push(`第 ${index + 1} 张背景图需要 http 或 https 地址`);
	});

	if (errors.length) return { ok: false, error: errors[0], config: null };
	return { ok: true, error: '', config: normalizeConfig(source, { fallbackRoutes: false }) };
}

export function normalizeConfig(input = {}, options = {}) {
	const source = input && typeof input === 'object' ? input : {};
	const routes = readRoutes(source)
		.filter((route) => isHttpUrl(route.url))
		.slice(0, LIMITS.routes)
		.map((route) => ({
			url: stripTrailingSlash(route.url.trim()),
			name: cleanText(route.name, LIMITS.name).replace(/#/g, '')
		}));

	const images = readList(source.IMG, LIMITS.images).filter(isHttpUrl);
	const config = {
		URLS: routes.map((route) => route.name ? `${route.url}#${route.name}` : route.url),
		routes,
		ROUTE_MODE: source.ROUTE_MODE === 'best' ? 'best' : 'first',
		KEEP_PATH: readBool(source.KEEP_PATH, DEFAULT_CONFIG.KEEP_PATH),
		JUMP_DELAY: clamp(source.JUMP_DELAY, LIMITS.jumpDelay[0], LIMITS.jumpDelay[1], DEFAULT_CONFIG.JUMP_DELAY),
		CHECK_TIMEOUT: clamp(source.CHECK_TIMEOUT, LIMITS.checkTimeout[0], LIMITS.checkTimeout[1], DEFAULT_CONFIG.CHECK_TIMEOUT),
		BOT_PROXY: isHttpUrl(source.BOT_PROXY) ? stripTrailingSlash(String(source.BOT_PROXY).trim()) : '',
		ADS: cleanText(source.ADS, LIMITS.ads),
		ICO: iconValue(source.ICO),
		PNG: iconValue(source.PNG),
		IMG: images,
		BEIAN: sanitizeFooter(source.BEIAN == null ? DEFAULT_CONFIG.BEIAN : source.BEIAN),
		TITLE: cleanText(source.TITLE, LIMITS.title) || DEFAULT_CONFIG.TITLE,
		NAME: cleanText(source.NAME, LIMITS.siteName) || DEFAULT_CONFIG.NAME,
		INAPP_GUIDE: readBool(source.INAPP_GUIDE, DEFAULT_CONFIG.INAPP_GUIDE),
		EXTERNAL_URL: externalUrl(source.EXTERNAL_URL),
		HINT: source.HINT == null ? DEFAULT_CONFIG.HINT : cleanText(source.HINT, LIMITS.hint)
	};

	if (!config.URLS.length && options.fallbackRoutes) {
		config.URLS = DEFAULT_CONFIG.URLS.slice();
		config.routes = [];
	}
	return config;
}

export function storedConfig(config) {
	return {
		routes: config.routes,
		URLS: config.URLS,
		ROUTE_MODE: config.ROUTE_MODE,
		KEEP_PATH: config.KEEP_PATH,
		JUMP_DELAY: config.JUMP_DELAY,
		CHECK_TIMEOUT: config.CHECK_TIMEOUT,
		BOT_PROXY: config.BOT_PROXY,
		ADS: config.ADS,
		ICO: config.ICO,
		PNG: config.PNG,
		IMG: config.IMG,
		BEIAN: config.BEIAN,
		TITLE: config.TITLE,
		NAME: config.NAME,
		INAPP_GUIDE: config.INAPP_GUIDE,
		EXTERNAL_URL: config.EXTERNAL_URL,
		HINT: config.HINT
	};
}

function readEnv(env, keys, fallback) {
	const names = Array.isArray(keys) ? keys : [keys];
	for (const name of names) {
		if (Object.prototype.hasOwnProperty.call(env, name) && env[name] != null && env[name] !== '') {
			return env[name];
		}
	}
	return fallback;
}

function readRoutes(source) {
	if (Array.isArray(source.routes)) {
		return source.routes.map(readRoute).filter((route) => route.url);
	}
	return readList(source.URLS, LIMITS.routes).map(parseRouteEntry).filter((route) => route.url);
}

function readRoute(item) {
	if (item && typeof item === 'object') {
		return {
			url: String(item.url || '').trim(),
			name: String(item.name || '').trim()
		};
	}
	return parseRouteEntry(item);
}

export function parseRouteEntry(entry) {
	const text = String(entry || '').trim();
	const hash = text.indexOf('#');
	if (hash === -1) return { url: text, name: '' };
	return {
		url: text.slice(0, hash).trim(),
		name: text.slice(hash + 1).trim()
	};
}

function readList(value, max) {
	if (Array.isArray(value)) {
		return value.map((item) => String(item || '').trim()).filter(Boolean).slice(0, max);
	}
	if (value == null || value === '') return [];
	return String(value)
		.split(/[\r\n,]+/)
		.map((item) => item.trim())
		.filter(Boolean)
		.slice(0, max);
}

function readBool(value, fallback) {
	if (value == null || value === '') return fallback;
	if (typeof value === 'boolean') return value;
	const text = String(value).trim().toLowerCase();
	if (['1', 'true', 'yes', 'on'].includes(text)) return true;
	if (['0', 'false', 'no', 'off'].includes(text)) return false;
	return fallback;
}

function clamp(value, min, max, fallback) {
	const number = Number(value);
	if (!Number.isFinite(number)) return fallback;
	return Math.min(max, Math.max(min, Math.round(number)));
}

function inRange(value, min, max) {
	const number = Number(value);
	return Number.isFinite(number) && number >= min && number <= max;
}

function cleanText(value, max) {
	return String(value || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, max);
}

function externalUrl(value) {
	const text = String(value || '').trim();
	if (!text || !isHttpUrl(text)) return DEFAULT_CONFIG.EXTERNAL_URL;
	return stripTrailingSlash(text);
}

function iconValue(value) {
	const text = String(value || '').trim();
	if (isHttpUrl(text) || isImageDataUrl(text)) return text;
	return '';
}

function stripTrailingSlash(url) {
	if (/^https?:\/\/[^/]+\/+$/i.test(url)) return url.replace(/\/+$/, '');
	return url.replace(/\/+$/, '') || url;
}
