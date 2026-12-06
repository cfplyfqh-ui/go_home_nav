import assert from 'node:assert/strict';
import test from 'node:test';
import { handleRequest } from '../functions/[[path]].js';
import {
	configFromEnv,
	decodeImageDataUrl,
	isImageDataUrl,
	joinTarget,
	normalizeAdminPath,
	pickBest,
	sanitizeFooter,
	validateConfigInput
} from '../src/config.js';
import { createSession, passwordMatches, readSession } from '../src/session.js';
import { generateHtml } from '../src/page.js';
import { normalizeConfig } from '../src/config.js';

const PASSWORD = 'secret-test';
const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function memoryKv() {
	const data = new Map();
	return {
		async get(key, type) {
			if (!data.has(key)) return null;
			const value = data.get(key);
			return type === 'json' ? JSON.parse(value) : value;
		},
		async put(key, value) {
			data.set(key, String(value));
		},
		async delete(key) {
			data.delete(key);
		}
	};
}

function envWith(kv = memoryKv()) {
	return { ADMIN_PASSWORD: PASSWORD, GATEWAY_KV: kv };
}

function call(path, env, options = {}) {
	const headers = new Headers();
	if (options.origin !== false) headers.set('origin', options.origin || 'http://127.0.0.1');
	if (options.cookie) headers.set('cookie', options.cookie);
	if (options.ip) headers.set('x-forwarded-for', options.ip);
	if (options.body != null) headers.set('content-type', 'application/json');
	return handleRequest(new Request(`http://127.0.0.1${path}`, {
		method: options.method || 'GET',
		headers,
		body: options.body == null ? undefined : JSON.stringify(options.body)
	}), env);
}

function cookieOf(response) {
	const cookies = response.headers.getSetCookie();
	assert.equal(cookies.length, 1);
	assert.match(cookies[0], /HttpOnly/);
	assert.match(cookies[0], /Path=\/admin/);
	return cookies[0].split(';')[0];
}

function scriptsOf(html) {
	return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
}

test('择优时选择延迟最低的线路，延迟相同则保留更靠前的线路', () => {
	const best = pickBest([
		{ index: 0, ok: true, latency: 180 },
		{ index: 1, ok: false, latency: 20 },
		{ index: 2, ok: true, latency: 90 },
		{ index: 3, ok: true, latency: 90 }
	]);
	assert.equal(best.index, 2);
	assert.equal(pickBest([{ index: 0, ok: false, latency: 1 }]), null);
});

test('保留路径只在开启时拼接', () => {
	assert.equal(joinTarget('https://cdn.example', '/posts', '?x=1', true), 'https://cdn.example/posts?x=1');
	assert.equal(joinTarget('https://cdn.example/home', '/posts', '', false), 'https://cdn.example/home');
});

test('环境变量可以指定择优，并关闭路径拼接', () => {
	const config = configFromEnv({
		URLS: 'https://a.example#主线路,https://b.example#备用',
		ROUTE_MODE: 'best',
		KEEP_PATH: 'false'
	});
	assert.equal(config.ROUTE_MODE, 'best');
	assert.equal(config.KEEP_PATH, false);
	assert.deepEqual(config.routes.map((route) => route.name), ['主线路', '备用']);
});

test('非法策略、空线路和脚本地址会被拒绝', () => {
	assert.equal(validateConfigInput({ routes: [] }).ok, false);
	assert.equal(validateConfigInput({ ROUTE_MODE: 'race', routes: [{ url: 'https://a.example' }] }).ok, false);
	assert.match(validateConfigInput({ routes: [{ url: 'javascript:alert(1)' }] }).error, /http/);
	const saved = validateConfigInput({
		ROUTE_MODE: 'best',
		KEEP_PATH: false,
		routes: [{ url: 'https://a.example/path/', name: '线路<script>' }],
		BEIAN: '<script>alert(1)</script><a href="https://example.com">链接</a>'
	});
	assert.equal(saved.ok, true);
	assert.equal(saved.config.routes[0].url, 'https://a.example/path');
	assert.equal(saved.config.BEIAN.includes('<script'), false);
	assert.match(saved.config.BEIAN, /<a href="https:\/\/example.com">/);
	assert.match(sanitizeFooter('<img src=x onerror="alert(1)">'), /<img src=x>/);
});

test('后台路径拒绝跳出目录', () => {
	assert.equal(normalizeAdminPath('/manage'), '/manage');
	assert.equal(normalizeAdminPath('../admin'), '/admin');
	assert.equal(normalizeAdminPath('//evil.example'), '/admin');
});

test('会话签名被改动或过期后失效', async () => {
	assert.equal(await passwordMatches('secret-test', PASSWORD), true);
	assert.equal(await passwordMatches('nope', PASSWORD), false);
	assert.equal(await passwordMatches('secret-test', ''), false);
	const token = await createSession(PASSWORD, 1_000);
	assert.ok(await readSession(token, PASSWORD, 1_000));
	assert.equal(await readSession(token, PASSWORD, 1_000 + 13 * 60 * 60 * 1000), null);
	const [body, sig] = token.split('.');
	assert.equal(await readSession(`${body}.${sig.slice(0, -1)}${sig.endsWith('a') ? 'b' : 'a'}`, PASSWORD, 1_000), null);
});

test('未配置线路时首页说明为空，默认策略是首个可用', async () => {
	const response = await call('/', envWith());
	const html = await response.text();
	assert.equal(response.status, 200);
	assert.match(html, /还没有配置线路/);
	assert.match(html, /"routeMode":"first"/);
	assert.doesNotMatch(html, /正在测速全部线路，结束后跳转最快的一条/);
	for (const script of scriptsOf(html)) new Function(script);
	const ready = generateHtml(normalizeConfig({
		ROUTE_MODE: 'first',
		routes: [{ url: 'https://a.example', name: '主线路' }]
	}), '/', '');
	assert.match(ready, /正在寻找首个可用线路/);
	assert.match(ready, /首个可用/);
	assert.match(ready, /id="countdown"/);
	assert.match(ready, /method: 'GET'/);
	assert.match(ready, /attempt\('manual'\)/);
	assert.match(ready, /attempt\('follow'\)/);
	assert.match(ready, /window\.open\(target, '_blank', 'noopener,noreferrer'\)/);
	assert.doesNotMatch(ready, /method: 'HEAD'/);
	assert.match(ready, /const maxAttempts = 5/);
	assert.doesNotMatch(ready, /仍在当前页面继续/);
	assert.match(ready, /viewBox="0 0 48 48"/);
	assert.match(ready, /Math\.ceil\(remain \/ 1000\)/);
	assert.match(ready, /id="browserGuide"/);
	assert.match(ready, /https:\/\/cfdl\.cc/);
	assert.match(ready, /"inAppGuide":true/);
	const quiet = generateHtml(normalizeConfig({
		INAPP_GUIDE: false,
		routes: [{ url: 'https://a.example', name: '主线路' }]
	}), '/', '');
	assert.doesNotMatch(quiet, /id="browserGuide"/);
	assert.match(quiet, /"inAppGuide":false/);
});

test('后台登录后可以改成择优，刷新首页会等待全部线路', async () => {
	const env = envWith();
	const denied = await call('/admin/api/config', env, {
		method: 'PUT',
		body: { ROUTE_MODE: 'best', routes: [{ url: 'https://slow.example', name: '慢' }, { url: 'https://fast.example', name: '快' }] }
	});
	assert.equal(denied.status, 401);

	const badOrigin = await call('/admin/login', env, {
		method: 'POST',
		origin: 'https://evil.example',
		body: { password: PASSWORD }
	});
	assert.equal(badOrigin.status, 403);

	const wrong = await call('/admin/login', env, { method: 'POST', body: { password: 'nope' } });
	assert.equal(wrong.status, 401);

	const login = await call('/admin/login', env, { method: 'POST', body: { password: PASSWORD } });
	assert.equal(login.status, 200);
	const cookie = cookieOf(login);

	const admin = await call('/admin', env, { cookie });
	const adminHtml = await admin.text();
	assert.match(adminHtml, /首个可用即跳转/);
	assert.match(adminHtml, /全部测完后择优/);
	assert.match(adminHtml, /跳转时带上当前访问路径/);
	assert.match(adminHtml, /id="inAppGuide"/);
	assert.match(adminHtml, /id="hint"/);
	assert.match(adminHtml, /https:\/\/cfdl\.cc/);
	assert.match(adminHtml, /id="icoFile"/);
	assert.match(adminHtml, /id="pngFile"/);
	assert.match(adminHtml, /id="save"/);
	assert.equal(adminHtml.includes(PASSWORD), false);
	for (const script of scriptsOf(adminHtml)) new Function(script);

	const invalid = await call('/admin/api/config', env, {
		method: 'PUT',
		cookie,
		body: { ROUTE_MODE: 'best', routes: [{ url: 'notaurl', name: '坏' }] }
	});
	assert.equal(invalid.status, 400);

	const save = await call('/admin/api/config', env, {
		method: 'PUT',
		cookie,
		body: {
			ROUTE_MODE: 'best',
			KEEP_PATH: false,
			JUMP_DELAY: 1200,
			CHECK_TIMEOUT: 2500,
			NAME: '<img src=x onerror=alert(1)>',
			TITLE: '发布页',
			routes: [
				{ name: '慢线', url: 'https://slow.example/' },
				{ name: '</script><script>alert(1)</script>', url: 'https://fast.example' }
			]
		}
	});
	assert.equal(save.status, 200);

	const home = await call('/posts/hello?from=nav', env);
	const html = await home.text();
	assert.match(html, /正在测速全部线路，结束后跳转最快的一条/);
	assert.match(html, /"routeMode":"best"/);
	assert.match(html, /"keepPath":false/);
	assert.match(html, /https:\/\/slow\.example/);
	assert.match(html, /https:\/\/fast\.example/);
	assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
	assert.equal(html.includes('</script><script>'), false);
	assert.match(html, /a\.latency - b\.latency/);
	assert.match(html, /boot\.routeMode !== 'best'/);
	for (const script of scriptsOf(html)) new Function(script);

	const lockedOut = await call('/admin', env);
	const loginHtml = await lockedOut.text();
	assert.match(loginHtml, /登录后台/);
	assert.match(loginHtml, /class="login-page"/);
	assert.equal(loginHtml.includes('https://fast.example'), false);
});

test('连续输错密码后暂时锁定', async () => {
	const env = envWith();
	for (let i = 0; i < 8; i += 1) {
		const response = await call('/admin/login', env, {
			method: 'POST',
			ip: '203.0.113.8',
			body: { password: 'wrong-password' }
		});
		assert.equal(response.status, 401);
	}
	const locked = await call('/admin/login', env, {
		method: 'POST',
		ip: '203.0.113.8',
		body: { password: PASSWORD }
	});
	assert.equal(locked.status, 429);
	const other = await call('/admin/login', env, {
		method: 'POST',
		ip: '203.0.113.9',
		body: { password: PASSWORD }
	});
	assert.equal(other.status, 200);
});

test('恢复默认后首页不再使用后台线路', async () => {
	const env = envWith();
	const login = await call('/admin/login', env, { method: 'POST', body: { password: PASSWORD } });
	const cookie = cookieOf(login);
	await call('/admin/api/config', env, {
		method: 'PUT',
		cookie,
		body: { ROUTE_MODE: 'first', routes: [{ url: 'https://only.example', name: '唯一' }] }
	});
	const reset = await call('/admin/api/config', env, { method: 'DELETE', cookie });
	assert.equal(reset.status, 200);
	const home = await call('/', env);
	assert.match(await home.text(), /还没有配置线路/);
});

test('没有管理密码或 KV 时给出明确错误', async () => {
	const noPassword = await call('/admin', {});
	assert.match(await noPassword.text(), /后台还没启用/);
	const login = await call('/admin/login', envWith(undefined), { method: 'POST', body: { password: PASSWORD } });
	const cookie = cookieOf(login);
	const save = await call('/admin/api/config', { ADMIN_PASSWORD: PASSWORD }, {
		method: 'PUT',
		cookie,
		body: { routes: [{ url: 'https://a.example', name: 'A' }] }
	});
	assert.equal(save.status, 503);
});

test('图标和 Logo 接受图片数据，并作为站点图标返回', async () => {
	assert.equal(isImageDataUrl(TINY_PNG), true);
	assert.equal(isImageDataUrl('data:image/svg+xml;base64,PHN2Zy8+'), false);
	assert.equal(isImageDataUrl(`data:image/png;base64,${'A'.repeat(800000)}`), false);
	const saved = validateConfigInput({
		routes: [{ url: 'https://a.example', name: '主线路' }],
		ICO: TINY_PNG,
		PNG: TINY_PNG
	});
	assert.equal(saved.ok, true);
	assert.equal(saved.config.ICO, TINY_PNG);
	const decoded = decodeImageDataUrl(TINY_PNG);
	assert.equal(decoded.type, 'image/png');
	assert.ok(decoded.bytes.length > 8);

	const env = envWith();
	const login = await call('/admin/login', env, { method: 'POST', body: { password: PASSWORD } });
	const cookie = cookieOf(login);
	const save = await call('/admin/api/config', env, {
		method: 'PUT',
		cookie,
		body: { routes: [{ url: 'https://a.example', name: '主线路' }], ICO: TINY_PNG, PNG: TINY_PNG }
	});
	assert.equal(save.status, 200);
	const icon = await call('/favicon.ico', env);
	assert.equal(icon.status, 200);
	assert.equal(icon.headers.get('content-type'), 'image/png');
	const home = await call('/', env);
	assert.match(await home.text(), /data:image\/png;base64,/);

	const rejected = validateConfigInput({
		routes: [{ url: 'https://a.example' }],
		PNG: 'data:text/html;base64,PGh0bWw+'
	});
	assert.equal(rejected.ok, false);
});

test('微信提示默认打开，非法外部网址会被拒绝', () => {
	const config = normalizeConfig({ routes: [{ url: 'https://a.example', name: '主线路' }] });
	assert.equal(config.INAPP_GUIDE, true);
	assert.equal(config.EXTERNAL_URL, 'https://cfdl.cc');
	assert.equal(config.HINT, '点线路卡片会在新窗口打开该网址，测速失败时也可以直接点。');
	const hinted = generateHtml(normalizeConfig({
		HINT: '<b>自定义提示</b>',
		routes: [{ url: 'https://a.example', name: '主线路' }]
	}), '/', '');
	assert.match(hinted, /&lt;b&gt;自定义提示&lt;\/b&gt;/);
	assert.equal(generateHtml(normalizeConfig({
		HINT: '',
		routes: [{ url: 'https://a.example', name: '主线路' }]
	}), '/', '').includes('class="hint"'), false);
	const saved = validateConfigInput({
		INAPP_GUIDE: false,
		EXTERNAL_URL: 'https://cfdl.cc/',
		routes: [{ url: 'https://a.example', name: '主线路' }]
	});
	assert.equal(saved.ok, true);
	assert.equal(saved.config.INAPP_GUIDE, false);
	assert.equal(saved.config.EXTERNAL_URL, 'https://cfdl.cc');
	assert.equal(validateConfigInput({
		EXTERNAL_URL: 'javascript:alert(1)',
		routes: [{ url: 'https://a.example' }]
	}).ok, false);
});

test('页面脚本不会被线路名称提前截断', () => {
	const html = generateHtml(normalizeConfig({
		TITLE: '</script><script>alert(1)</script>',
		routes: [{ url: 'https://example.com', name: '</script><script>alert(1)</script>' }]
	}), '/', '');
	assert.equal(scriptsOf(html).length, 1);
	new Function(scriptsOf(html)[0]);
});
