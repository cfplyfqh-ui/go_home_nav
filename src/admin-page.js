import { escapeHtml, jsonForScript } from './config.js';

export function renderAdmin({ authed, passwordConfigured, adminPath, config, kv }) {
	if (!passwordConfigured) {
		return layout('后台未启用', `
			<h1>后台还没启用</h1>
			<p>先在 Cloudflare 设置环境变量 <code>ADMIN_PASSWORD</code>，再重新部署。本地调试可以把密码写进 <code>.dev.vars</code>。</p>
		`);
	}
	if (!authed) return layout('登录后台', loginHtml(adminPath));
	return layout('线路后台', appHtml(adminPath, config, kv));
}

function layout(title, body) {
	return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<meta name="robots" content="noindex">
	<meta name="color-scheme" content="light dark">
	<title>${escapeHtml(title)}</title>
	<style>
		:root { color-scheme: light dark; --bg: #eef2ff; --panel: rgba(255,255,255,.86); --text: #1f2937; --muted: #6b7280; --line: rgba(15,23,42,.08); --green: #047857; --green-bg: #dcfce7; --danger: #b91c1c; --danger-bg: #fee2e2; }
		@media (prefers-color-scheme: dark) {
			:root { --bg: #0f172a; --panel: rgba(17,24,39,.9); --text: #f3f4f6; --muted: #94a3b8; --line: rgba(255,255,255,.1); --green: #34d399; --green-bg: rgba(5,150,105,.2); --danger: #f87171; --danger-bg: rgba(220,38,38,.22); }
		}
		* { box-sizing: border-box; }
		body { margin: 0; min-height: 100vh; font-family: "PingFang SC", "Noto Sans SC", "Segoe UI", sans-serif; color: var(--text); background: var(--bg); padding: 28px 16px 48px; }
		main { width: min(920px, 100%); margin: 0 auto; background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 24px; }
		h1 { font-size: 28px; margin: 0 0 8px; }
		h2 { font-size: 16px; margin: 22px 0 10px; }
		p { color: var(--muted); line-height: 1.6; }
		code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
		label { display: grid; gap: 6px; font-size: 14px; font-weight: 600; }
		input, textarea, button { font: inherit; }
		input[type="text"], input[type="url"], input[type="password"], input[type="number"], textarea { width: 100%; border: 1px solid var(--line); background: transparent; color: inherit; border-radius: 8px; padding: 10px 12px; }
		textarea { min-height: 88px; resize: vertical; }
		.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
		.choice, .check { display: flex; gap: 10px; align-items: flex-start; font-weight: 500; border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
		.choice small, .check span, .note { color: var(--muted); font-weight: 400; line-height: 1.55; }
		.choices { display: grid; gap: 10px; }
		.route { display: grid; grid-template-columns: minmax(120px, 180px) minmax(0, 1fr) auto auto auto; gap: 8px; margin-bottom: 8px; }
		.actions, .row-actions { display: flex; flex-wrap: wrap; gap: 8px; }
		button { border: 0; border-radius: 8px; padding: 10px 14px; background: #111827; color: white; cursor: pointer; }
		button.secondary { background: transparent; color: inherit; border: 1px solid var(--line); }
		button.danger { background: var(--danger-bg); color: var(--danger); }
		.status { min-height: 1.4em; font-weight: 700; }
		.status.ok { color: var(--green); }
		.status.bad { color: var(--danger); }
		.banner { border-radius: 8px; padding: 10px 12px; background: var(--danger-bg); color: var(--danger); }
		.banner.ok { background: var(--green-bg); color: var(--green); }
		.login { display: grid; gap: 12px; max-width: 420px; }
		@media (max-width: 720px) { .grid, .route { grid-template-columns: 1fr; } }
	</style>
</head>
<body>
	<main>
		${body}
	</main>
</body>
</html>`;
}

function loginHtml(adminPath) {
	const boot = jsonForScript({ adminPath });
	return `
		<h1>登录后台</h1>
		<p>登录后可以改线路，并选择跳转方式。</p>
		<form class="login" id="loginForm">
			<label>管理密码
				<input type="password" name="password" autocomplete="current-password" required>
			</label>
			<button type="submit">登录</button>
			<div class="status" id="status" role="status"></div>
		</form>
		<script>
			const boot = ${boot};
			const form = document.getElementById('loginForm');
			const status = document.getElementById('status');
			form.addEventListener('submit', async function (event) {
				event.preventDefault();
				status.className = 'status';
				status.textContent = '正在登录...';
				const response = await fetch(boot.adminPath + '/login', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ password: new FormData(form).get('password') })
				});
				const data = await response.json().catch(function () { return {}; });
				if (!response.ok) {
					status.className = 'status bad';
					status.textContent = data.error || '登录失败';
					return;
				}
				location.reload();
			});
		</script>
	`;
}

function appHtml(adminPath, config, kv) {
	const boot = jsonForScript({
		adminPath,
		kv: Boolean(kv),
		source: config.source || 'env',
		config: {
			routeMode: config.ROUTE_MODE,
			keepPath: config.KEEP_PATH,
			jumpDelay: config.JUMP_DELAY,
			checkTimeout: config.CHECK_TIMEOUT,
			name: config.NAME,
			title: config.TITLE,
			beian: config.BEIAN,
			ico: config.ICO,
			png: config.PNG,
			images: config.IMG || [],
			botProxy: config.BOT_PROXY,
			ads: config.ADS,
			routes: config.routes || []
		}
	});
	return `
		<h1>线路后台</h1>
		<p id="sourceLine"></p>
		<div id="kvBanner"></div>
		<h2>跳转策略</h2>
		<div class="choices">
			<label class="choice">
				<input type="radio" name="routeMode" value="first">
				<span><strong>首个可用即跳转</strong><br><small>和原项目一样：所有线路同时开始测速，第一条连上的线路等待跳转延迟后打开。后面的结果仍会显示，但不再改目的地。</small></span>
			</label>
			<label class="choice">
				<input type="radio" name="routeMode" value="best">
				<span><strong>全部测完后择优</strong><br><small>所有线路同时测速，等全部结束或超时后，在能打开的线路里选延迟最低的一条再跳转。延迟相同则用列表里更靠前的线路。</small></span>
			</label>
		</div>
		<p class="note">这里的“可用”与原项目相同：访客浏览器发出的请求完成就算连上，超时或网络失败算不可用。跨域限制下页面读不到对方真实的 HTTP 状态码。显示的延迟是访客自己的网络，不是 Cloudflare 机房到目标站的延迟。</p>
		<label class="check">
			<input type="checkbox" id="keepPath">
			<span>跳转时带上当前访问路径。博客镜像要打开同一篇文章时保持打开；发布页只进入固定网址时关掉。</span>
		</label>
		<div class="grid">
			<label>跳转延迟（毫秒）<input id="jumpDelay" type="number" min="0" max="30000" step="100"></label>
			<label>单条测速超时（毫秒）<input id="checkTimeout" type="number" min="800" max="10000" step="100"></label>
			<label>站点名称<input id="siteName" type="text" maxlength="40"></label>
			<label>页面标题<input id="siteTitle" type="text" maxlength="80"></label>
		</div>
		<h2>线路</h2>
		<div id="routes"></div>
		<div class="actions"><button type="button" class="secondary" id="addRoute">添加线路</button></div>
		<h2>页面</h2>
		<div class="grid">
			<label>图标地址<input id="ico" type="url" placeholder="https://example.com/favicon.ico"></label>
			<label>Logo 地址<input id="png" type="url" placeholder="https://example.com/logo.png"></label>
		</div>
		<label>背景图，每行一个地址<textarea id="images"></textarea></label>
		<label>页脚 HTML<textarea id="beian"></textarea></label>
		<h2>高级</h2>
		<div class="grid">
			<label>爬虫反代地址<input id="botProxy" type="url" placeholder="留空则使用第一条线路"></label>
			<label>ads.txt<textarea id="ads"></textarea></label>
		</div>
		<div class="actions" style="margin-top: 18px">
			<button type="button" id="save">保存</button>
			<button type="button" class="secondary" id="preview">查看首页</button>
			<button type="button" class="secondary" id="logout">退出</button>
			<button type="button" class="danger" id="reset">恢复默认</button>
		</div>
		<div class="status" id="status" role="status"></div>
		<script>
			const boot = ${boot};
			const routesRoot = document.getElementById('routes');
			const status = document.getElementById('status');
			const sourceLine = document.getElementById('sourceLine');
			sourceLine.textContent = boot.source === 'kv'
				? '当前显示的是后台已保存的配置。'
				: '当前显示的是环境变量或内置默认。点保存后写入 KV。';
			if (!boot.kv) {
				const banner = document.getElementById('kvBanner');
				banner.className = 'banner';
				banner.textContent = '还没有绑定 GATEWAY_KV，现在可以看设置，但不能保存。';
			}
			document.querySelector('input[name="routeMode"][value="' + (boot.config.routeMode === 'best' ? 'best' : 'first') + '"]').checked = true;
			document.getElementById('keepPath').checked = Boolean(boot.config.keepPath);
			document.getElementById('jumpDelay').value = boot.config.jumpDelay;
			document.getElementById('checkTimeout').value = boot.config.checkTimeout;
			document.getElementById('siteName').value = boot.config.name || '';
			document.getElementById('siteTitle').value = boot.config.title || '';
			document.getElementById('ico').value = boot.config.ico || '';
			document.getElementById('png').value = boot.config.png || '';
			document.getElementById('images').value = (boot.config.images || []).join('\\n');
			document.getElementById('beian').value = boot.config.beian || '';
			document.getElementById('botProxy').value = boot.config.botProxy || '';
			document.getElementById('ads').value = boot.config.ads || '';

			function field(type, value, placeholder, fieldName) {
				const input = document.createElement('input');
				input.type = type;
				input.value = value || '';
				input.placeholder = placeholder;
				input.dataset.field = fieldName;
				return input;
			}

			function renderRoutes(routes) {
				routesRoot.replaceChildren();
				(routes.length ? routes : [{ url: '', name: '' }]).forEach(function (route) {
					const row = document.createElement('div');
					row.className = 'route';
					const up = document.createElement('button');
					up.type = 'button';
					up.className = 'secondary';
					up.textContent = '上移';
					const down = document.createElement('button');
					down.type = 'button';
					down.className = 'secondary';
					down.textContent = '下移';
					const remove = document.createElement('button');
					remove.type = 'button';
					remove.className = 'secondary';
					remove.textContent = '删除';
					up.addEventListener('click', function () { move(row, -1); });
					down.addEventListener('click', function () { move(row, 1); });
					remove.addEventListener('click', function () { row.remove(); if (!routesRoot.children.length) renderRoutes([]); });
					row.append(field('text', route.name, '显示名称', 'name'), field('url', route.url, 'https://example.com', 'url'), up, down, remove);
					routesRoot.appendChild(row);
				});
			}

			function move(row, delta) {
				const rows = Array.from(routesRoot.children);
				const index = rows.indexOf(row);
				const next = index + delta;
				if (next < 0 || next >= rows.length) return;
				routesRoot.insertBefore(row, delta < 0 ? rows[next] : rows[next].nextSibling);
			}

			function collectRoutes() {
				return Array.from(routesRoot.querySelectorAll('.route')).map(function (row) {
					return {
						name: row.querySelector('[data-field="name"]').value.trim(),
						url: row.querySelector('[data-field="url"]').value.trim()
					};
				}).filter(function (route) { return route.url || route.name; });
			}

			function show(text, ok) {
				status.className = ok ? 'status ok' : 'status bad';
				status.textContent = text;
			}

			renderRoutes(boot.config.routes || []);
			document.getElementById('addRoute').addEventListener('click', function () {
				const current = collectRoutes();
				current.push({ url: '', name: '' });
				renderRoutes(current);
			});
			document.getElementById('preview').addEventListener('click', function () { window.open('/', '_blank', 'noopener'); });
			document.getElementById('logout').addEventListener('click', async function () {
				await fetch(boot.adminPath + '/logout', { method: 'POST' });
				location.reload();
			});
			document.getElementById('reset').addEventListener('click', async function () {
				if (!window.confirm('恢复后会删除后台保存的配置，页面回到环境变量或内置默认。确定吗？')) return;
				const response = await fetch(boot.adminPath + '/api/config', { method: 'DELETE' });
				const data = await response.json().catch(function () { return {}; });
				if (!response.ok) { show(data.error || '恢复失败', false); return; }
				location.reload();
			});
			document.getElementById('save').addEventListener('click', async function () {
				const mode = document.querySelector('input[name="routeMode"]:checked');
				const payload = {
					ROUTE_MODE: mode ? mode.value : 'first',
					KEEP_PATH: document.getElementById('keepPath').checked,
					JUMP_DELAY: Number(document.getElementById('jumpDelay').value),
					CHECK_TIMEOUT: Number(document.getElementById('checkTimeout').value),
					NAME: document.getElementById('siteName').value,
					TITLE: document.getElementById('siteTitle').value,
					ICO: document.getElementById('ico').value,
					PNG: document.getElementById('png').value,
					IMG: document.getElementById('images').value.split(/\\n+/).map(function (item) { return item.trim(); }).filter(Boolean),
					BEIAN: document.getElementById('beian').value,
					BOT_PROXY: document.getElementById('botProxy').value,
					ADS: document.getElementById('ads').value,
					routes: collectRoutes()
				};
				show('正在保存...', true);
				const response = await fetch(boot.adminPath + '/api/config', {
					method: 'PUT',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(payload)
				});
				const data = await response.json().catch(function () { return {}; });
				if (!response.ok) { show(data.error || '保存失败', false); return; }
				show('已保存。刷新首页就会用新配置。', true);
			});
		</script>
	`;
}
