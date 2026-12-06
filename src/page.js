import { escapeHtml, jsonForScript } from './config.js';

function chromeIcon() {
	return `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#34A853"/><path fill="#EA4335" d="M24 24 24 4a20 20 0 0 1 17.32 30z"/><path fill="#FBBC04" d="M24 24 41.32 34a20 20 0 0 1-34.64 0z"/><circle cx="24" cy="24" r="8.5" fill="#fff"/><circle cx="24" cy="24" r="6" fill="#4285F4"/></svg>`;
}

function firefoxIcon() {
	return `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="25" cy="26" r="14" fill="#0060DF"/><path fill="#00B3F4" d="M18 30c1.5 5 7 8 12 7 1.5-3-.5-5-.5-5 4.5.6 7-2 7-5.5-3.5 1.6-6 .6-6 .6s1.6-4.2-1.6-6.8c-4.2 1.6-7 5-8 9 .8 0 1.6.2 2.1.3z"/><path fill="#FF7139" d="M8.5 31C9 21 15 12.5 25 9c-.8 4.6 2.2 6.6 2.2 6.6-6.4.8-8.6 5.4-7.6 9.2 4.6-3.6 11.2-2.8 13.2.8-.8 5.4-7.2 9.2-13.6 7.4-3.6-.8-6.4-3.4-8.2-6.2 1.6-1.4 3.2-2.6 3.2-4.6-2 .2-4.2.6-5.7 1.8z"/><path fill="#FF4F1A" d="M27 11.5c3.6.8 6.4 4.2 6.6 8.2-2.8-.8-4.6.2-4.6.2s-.6-3.4-3.6-4.6c.2-1.6.8-2.8 1.6-3.8z"/><path fill="#FFE24A" d="M19.5 20.5c1.8.8 2.8 2.6 2.8 4.4-2.6-.6-3.6.8-3.6.8.2-2.4-.8-4.2.8-5.2z"/></svg>`;
}

function operaIcon() {
	return `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#FF1B2D"/><path fill="#fff" d="M28.5 11.2c-7.2 0-13 5.7-13 12.8s5.8 12.8 13 12.8c3.4 0 6.5-1.3 8.8-3.4-2.6 3-6.4 4.9-10.7 4.9C18.2 38.3 11 31.2 11 22.4S18.2 6.5 26.6 6.5c4.3 0 8.1 1.9 10.7 4.9-2.3-2.1-5.4-3.4-8.8-3.4z"/></svg>`;
}

const FALLBACK_AVATAR = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><circle cx="40" cy="40" r="40" fill="#10b981"/><path d="M24 40h32M40 24v32" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>'
)}`;

export function generateHtml(config, path, params) {
	const routes = Array.isArray(config.routes) ? config.routes : [];
	const images = Array.isArray(config.IMG) ? config.IMG : [];
	const img = images.length ? images[Math.floor(Math.random() * images.length)] : '';
	const backgroundImage = img ? `url(${JSON.stringify(img)})` : 'var(--default-bg)';
	const empty = routes.length === 0;
	const best = config.ROUTE_MODE === 'best';
	const subtitle = empty
		? '还没有配置线路'
		: best
			? '正在测速全部线路，结束后跳转最快的一条'
			: '正在寻找首个可用线路';
	const summary = empty ? '未配置' : (best ? '择优测速' : '首个可用');
	const avatar = config.PNG || FALLBACK_AVATAR;
	const boot = {
		routes: routes.map((route) => ({ url: route.url, name: route.name || '' })),
		routeMode: best ? 'best' : 'first',
		keepPath: Boolean(config.KEEP_PATH),
		jumpDelay: Number(config.JUMP_DELAY) || 0,
		checkTimeout: Number(config.CHECK_TIMEOUT) || 3000,
		path: path || '/',
		params: params || '',
		inAppGuide: Boolean(config.INAPP_GUIDE),
		externalUrl: config.EXTERNAL_URL || 'https://cfdl.cc'
	};
	const externalUrl = boot.externalUrl;

	return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<meta name="color-scheme" content="light dark">
	<title>${escapeHtml(config.NAME)} - ${escapeHtml(config.TITLE)}</title>
	<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&display=swap" rel="stylesheet">
	<style>
		:root {
			color-scheme: light dark;
			--primary-color: #10b981;
			--accent-color: #2563eb;
			--danger-color: #dc2626;
			--page-bg-color: #eef2ff;
			--default-bg:
				linear-gradient(135deg, rgba(14, 165, 233, 0.18), transparent 34%),
				linear-gradient(315deg, rgba(16, 185, 129, 0.18), transparent 38%),
				repeating-linear-gradient(90deg, rgba(37, 99, 235, 0.08) 0 1px, transparent 1px 72px),
				repeating-linear-gradient(0deg, rgba(37, 99, 235, 0.06) 0 1px, transparent 1px 72px),
				linear-gradient(135deg, #f8fafc 0%, #ecfeff 46%, #eef2ff 100%);
			--body-overlay: linear-gradient(135deg, rgba(255, 255, 255, 0.12), rgba(15, 23, 42, 0.18)), rgba(0, 0, 0, 0.08);
			--panel-bg: rgba(255, 255, 255, 0.78);
			--panel-border: rgba(255, 255, 255, 0.56);
			--text-main: #1f2937;
			--text-secondary: #4b5563;
			--text-muted: #6b7280;
			--panel-shadow: 0 24px 70px rgba(15, 23, 42, 0.18);
			--avatar-border: rgba(255, 255, 255, 0.78);
			--avatar-shadow: 0 12px 28px rgba(15, 23, 42, 0.18);
			--ring-primary: #10b981;
			--ring-accent: #2563eb;
			--item-bg: rgba(255, 255, 255, 0.64);
			--item-hover-bg: rgba(255, 255, 255, 0.92);
			--item-border: rgba(255, 255, 255, 0.36);
			--item-hover-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
			--fastest-bg: rgba(236, 253, 245, 0.92);
			--fastest-border: #34d399;
			--fastest-shadow: rgba(16, 185, 129, 0.15);
			--shine-color: rgba(255, 255, 255, 0.4);
			--url-dot-glow: rgba(37, 99, 235, 0.12);
			--summary-bg: rgba(236, 253, 245, 0.7);
			--summary-border: rgba(16, 185, 129, 0.22);
			--summary-error-bg: rgba(254, 226, 226, 0.72);
			--summary-error-border: rgba(220, 38, 38, 0.28);
			--status-glow: rgba(16, 185, 129, 0.14);
			--error-glow: rgba(220, 38, 38, 0.14);
			--checking-text: #4b5563;
			--checking-bg: rgba(0, 0, 0, 0.05);
			--footer-border: rgba(148, 163, 184, 0.22);
			--good-text: #047857;
			--good-bg: #dcfce7;
			--fair-text: #b45309;
			--fair-bg: #fef3c7;
			--poor-text: #b91c1c;
			--poor-bg: #fee2e2;
		}
		@media (prefers-color-scheme: dark) {
			:root {
				--primary-color: #34d399;
				--accent-color: #60a5fa;
				--danger-color: #f87171;
				--page-bg-color: #020617;
				--default-bg:
					linear-gradient(135deg, rgba(37, 99, 235, 0.22), transparent 36%),
					linear-gradient(315deg, rgba(16, 185, 129, 0.14), transparent 40%),
					repeating-linear-gradient(90deg, rgba(148, 163, 184, 0.08) 0 1px, transparent 1px 72px),
					repeating-linear-gradient(0deg, rgba(148, 163, 184, 0.06) 0 1px, transparent 1px 72px),
					linear-gradient(135deg, #020617 0%, #0f172a 52%, #111827 100%);
				--body-overlay: linear-gradient(135deg, rgba(15, 23, 42, 0.28), rgba(0, 0, 0, 0.58)), rgba(0, 0, 0, 0.46);
				--panel-bg: rgba(17, 24, 39, 0.78);
				--panel-border: rgba(255, 255, 255, 0.12);
				--text-main: #f3f4f6;
				--text-secondary: #9ca3af;
				--text-muted: #94a3b8;
				--panel-shadow: 0 24px 70px rgba(0, 0, 0, 0.35);
				--avatar-border: rgba(255, 255, 255, 0.18);
				--avatar-shadow: 0 12px 28px rgba(0, 0, 0, 0.42);
				--ring-primary: #34d399;
				--ring-accent: #60a5fa;
				--item-bg: rgba(31, 41, 55, 0.6);
				--item-hover-bg: rgba(31, 41, 55, 0.9);
				--item-border: rgba(255, 255, 255, 0.1);
				--item-hover-shadow: 0 10px 24px rgba(0, 0, 0, 0.24);
				--fastest-bg: rgba(6, 95, 70, 0.32);
				--fastest-border: #059669;
				--fastest-shadow: rgba(16, 185, 129, 0.1);
				--shine-color: rgba(255, 255, 255, 0.14);
				--url-dot-glow: rgba(96, 165, 250, 0.18);
				--summary-bg: rgba(5, 150, 105, 0.14);
				--summary-border: rgba(52, 211, 153, 0.24);
				--summary-error-bg: rgba(127, 29, 29, 0.34);
				--summary-error-border: rgba(248, 113, 113, 0.24);
				--status-glow: rgba(52, 211, 153, 0.16);
				--error-glow: rgba(248, 113, 113, 0.16);
				--checking-text: #cbd5e1;
				--checking-bg: rgba(255, 255, 255, 0.1);
				--footer-border: rgba(148, 163, 184, 0.18);
				--good-text: #34d399;
				--good-bg: rgba(5, 150, 105, 0.2);
				--fair-text: #fbbf24;
				--fair-bg: rgba(217, 119, 6, 0.22);
				--poor-text: #f87171;
				--poor-bg: rgba(220, 38, 38, 0.22);
			}
		}
		* { margin: 0; padding: 0; box-sizing: border-box; }
		body {
			font-family: 'Outfit', 'PingFang SC', 'Noto Sans SC', sans-serif;
			position: relative;
			min-height: 100vh;
			min-height: 100svh;
			display: flex;
			justify-content: center;
			align-items: center;
			background-color: var(--page-bg-color);
			background-image: ${backgroundImage};
			background-size: cover;
			background-position: center;
			background-attachment: fixed;
			color: var(--text-main);
			overflow-x: hidden;
			padding: 32px 16px;
		}
		body::before {
			content: '';
			position: fixed;
			inset: 0;
			background: var(--body-overlay);
			backdrop-filter: blur(4px);
			pointer-events: none;
			z-index: 0;
		}
		.container {
			position: relative;
			z-index: 1;
			background: var(--panel-bg);
			backdrop-filter: blur(22px);
			-webkit-backdrop-filter: blur(22px);
			border: 1px solid var(--panel-border);
			border-radius: 12px;
			padding: 28px;
			width: min(92vw, 760px);
			box-shadow: var(--panel-shadow);
			display: grid;
			gap: 24px;
			animation: slideUp 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) both;
		}
		@keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: none; opacity: 1; } }
		.topbar { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 18px; align-items: center; }
		.logo-wrapper { position: relative; width: 84px; height: 84px; border-radius: 50%; background: #10b981; }
		.logo { width: 100%; height: 100%; border-radius: 50%; border: 4px solid var(--avatar-border); object-fit: cover; box-shadow: var(--avatar-shadow); background: #10b981; }
		.countdown { position: absolute; inset: 0; z-index: 2; display: none; align-items: center; justify-content: center; color: #fff; font-size: 34px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; pointer-events: none; }
		.logo-wrapper.is-counting .countdown { display: flex; }
		.logo-wrapper.is-counting .logo { opacity: 0; }
		.status-ring { position: absolute; inset: -7px; border-radius: 50%; border: 2px solid transparent; border-top-color: var(--ring-primary); border-right-color: var(--ring-accent); opacity: 0; }
		.logo-wrapper.is-logo-ready .status-ring { animation: spin 2s linear infinite; opacity: 1; }
		@keyframes spin { to { transform: rotate(360deg); } }
		.eyebrow { color: var(--text-muted); font-size: 12px; font-weight: 700; margin-bottom: 5px; text-transform: uppercase; }
		h1 { font-size: 30px; line-height: 1.18; font-weight: 700; overflow-wrap: anywhere; }
		.subtitle { font-size: 15px; color: var(--text-secondary); margin-top: 8px; }
		.subtitle.is-success { color: var(--primary-color); }
		.subtitle.is-error { color: var(--danger-color); }
		.summary-badge { justify-self: end; min-width: 112px; border-radius: 8px; border: 1px solid var(--summary-border); background: var(--summary-bg); color: var(--primary-color); display: flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 14px; font-size: 13px; font-weight: 700; white-space: nowrap; }
		.summary-badge.error { border-color: var(--summary-error-border); background: var(--summary-error-bg); color: var(--danger-color); }
		.status-dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 4px var(--status-glow); }
		.summary-badge.error .status-dot { box-shadow: 0 0 0 4px var(--error-glow); }
		.url-list { list-style: none; display: flex; flex-direction: column; gap: 10px; }
		.url-item { background: var(--item-bg); padding: 14px 16px; border-radius: 8px; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 16px; align-items: center; border: 1px solid var(--item-border); cursor: pointer; }
		.url-item:hover { background: var(--item-hover-bg); transform: translateY(-2px); box-shadow: var(--item-hover-shadow); }
		.url-item.fastest { background: var(--fastest-bg); border-color: var(--fastest-border); box-shadow: 0 8px 20px var(--fastest-shadow); }
		.url-info { position: relative; min-width: 0; padding-left: 20px; }
		.url-info::before { content: ''; position: absolute; top: 8px; left: 0; width: 8px; height: 8px; border-radius: 50%; background: var(--accent-color); box-shadow: 0 0 0 4px var(--url-dot-glow); }
		.url-line { display: flex; align-items: center; gap: 8px; min-width: 0; }
		.url-name { font-weight: 600; font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.url-host { display: block; margin-top: 4px; color: var(--text-muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.pick-tag { flex: none; font-style: normal; font-size: 12px; color: var(--good-text); background: var(--good-bg); border-radius: 999px; padding: 2px 8px; }
		.url-latency { font-size: 15px; font-weight: 600; min-width: 98px; height: 36px; padding: 0 16px; border-radius: 8px; display: flex; align-items: center; justify-content: center; white-space: nowrap; }
		.latency-good { color: var(--good-text); background: var(--good-bg); }
		.latency-fair { color: var(--fair-text); background: var(--fair-bg); }
		.latency-poor { color: var(--poor-text); background: var(--poor-bg); }
		.latency-checking { color: var(--checking-text); background: var(--checking-bg); animation: pulse 1.5s infinite; }
		@keyframes pulse { 50% { opacity: 1; } 0%, 100% { opacity: 0.6; } }
		.hint { color: var(--text-muted); font-size: 12px; text-align: center; }
		.footer { border-top: 1px solid var(--footer-border); padding-top: 18px; font-size: 13px; color: var(--text-secondary); text-align: center; }
		.footer a { color: var(--primary-color); text-decoration: none; font-weight: 600; }
		body.guide-open { overflow: hidden; }
		.browser-guide { position: fixed; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; padding: 24px 16px; background: rgba(2, 6, 23, 0.62); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); }
		.browser-guide[hidden] { display: none; }
		.guide-corner { position: absolute; top: 14px; right: 14px; max-width: 210px; padding: 10px 12px; border-radius: 12px; background: #fff; color: #111827; font-size: 13px; font-weight: 700; line-height: 1.45; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.28); }
		.guide-corner::before { content: ''; position: absolute; top: -7px; right: 22px; border: 7px solid transparent; border-bottom-color: #fff; border-top: 0; }
		.guide-card { width: min(440px, 100%); border-radius: 18px; padding: 26px 22px 18px; background: var(--panel-bg); border: 1px solid var(--panel-border); box-shadow: var(--panel-shadow); text-align: center; }
		.guide-kicker { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 10px; padding: 4px 10px; border-radius: 999px; background: rgba(16, 185, 129, 0.14); color: var(--primary-color); font-size: 12px; font-weight: 700; }
		.guide-card h2 { font-size: 26px; line-height: 1.25; margin-bottom: 8px; }
		.guide-card p { color: var(--text-secondary); font-size: 14px; line-height: 1.65; }
		.guide-browsers { display: flex; justify-content: center; gap: 14px; margin: 18px 0 8px; }
		.guide-browsers span { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 72px; font-size: 12px; font-weight: 700; }
		.guide-browsers svg { width: 46px; height: 46px; display: block; filter: drop-shadow(0 8px 16px rgba(15, 23, 42, 0.18)); }
		.guide-url { margin: 14px 0; padding: 13px 14px; border-radius: 12px; border: 1px dashed rgba(16, 185, 129, 0.55); background: rgba(16, 185, 129, 0.1); color: var(--primary-color); font-size: 18px; font-weight: 700; letter-spacing: 0.01em; word-break: break-all; user-select: all; -webkit-user-select: all; }
		.guide-copy { width: 100%; border: 0; border-radius: 12px; padding: 13px 16px; background: #047857; color: #fff; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
		.guide-copy.is-done { background: #065f46; }
		.guide-tip { margin-top: 12px; font-size: 13px; }
		@media (min-width: 720px) {
			.guide-corner { top: 22px; right: 22px; }
		}
		@media (max-width: 640px) {
			.topbar { grid-template-columns: auto minmax(0, 1fr); }
			.logo-wrapper { width: 68px; height: 68px; }
			.countdown { font-size: 28px; }
			h1 { font-size: 26px; }
			.summary-badge { grid-column: 1 / -1; justify-self: stretch; }
			.url-item { grid-template-columns: minmax(0, 1fr); }
			.url-latency { width: 100%; }
		}
	</style>
</head>
<body>
	<div class="container">
		<div class="topbar">
			<div class="logo-wrapper">
				<div class="status-ring"></div>
				<img class="logo" src="${escapeHtml(avatar)}" alt="${escapeHtml(config.NAME)}">
				<div class="countdown" id="countdown" aria-live="polite"></div>
			</div>
			<div>
				<div class="eyebrow">${escapeHtml(config.NAME)}</div>
				<h1>${escapeHtml(config.TITLE)}</h1>
				<div class="${empty ? 'subtitle is-error' : 'subtitle'}">${subtitle}</div>
			</div>
			<div class="${empty ? 'summary-badge error' : 'summary-badge'}">
				<span class="status-dot"></span>
				<span class="summary-label">${summary}</span>
			</div>
		</div>
		<ul class="url-list" id="urlList"></ul>
		${config.HINT ? `<p class="hint">${escapeHtml(config.HINT)}</p>` : ''}
		<div class="footer">${config.BEIAN || ''}</div>
	</div>
	${boot.inAppGuide ? `<div class="browser-guide" id="browserGuide" hidden>
		<div class="guide-corner">点右上角 <strong>···</strong><br>选择在浏览器中打开</div>
		<div class="guide-card" role="dialog" aria-modal="true" aria-labelledby="guideTitle">
			<div class="guide-kicker" id="guideApp">内置浏览器</div>
			<h2 id="guideTitle">请用外部浏览器打开</h2>
			<p>微信和 QQ 的内置浏览器无法可靠完成测速。请复制网址，用下面这些浏览器打开。</p>
			<div class="guide-browsers" aria-label="推荐浏览器">
				<span>${chromeIcon()}Chrome</span>
				<span>${firefoxIcon()}Firefox</span>
				<span>${operaIcon()}Opera</span>
			</div>
			<div class="guide-url" id="guideUrl">${escapeHtml(externalUrl)}</div>
			<button class="guide-copy" id="copyUrl" type="button">复制网址</button>
			<p class="guide-tip">复制后到 Chrome、Firefox 或 Opera 的地址栏粘贴。也可以用右上角菜单直接跳出。</p>
		</div>
	</div>` : ''}
	<script>
${clientScript(boot)}
	</script>
</body>
</html>`;
}

function clientScript(boot) {
	return `
		const boot = ${jsonForScript(boot)};
		const list = document.getElementById('urlList');
		const subtitle = document.querySelector('.subtitle');
		const summary = document.querySelector('.summary-badge');
		const summaryLabel = document.querySelector('.summary-label');
		const container = document.querySelector('.container');
		const logoWrapper = document.querySelector('.logo-wrapper');
		const logo = document.querySelector('.logo');
		let left = false;
		let hasWinner = false;

		function updateViewportFit() {
			const isMobile = window.matchMedia('(max-width: 640px)').matches;
			const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
			const bodyStyle = getComputedStyle(document.body);
			const verticalPadding = parseFloat(bodyStyle.paddingTop) + parseFloat(bodyStyle.paddingBottom);
			document.body.classList.toggle('is-short-mobile', isMobile && container.offsetHeight + verticalPadding > viewportHeight);
		}

		function targetOf(url) {
			if (!boot.keepPath) return url;
			return String(url) + boot.path + boot.params;
		}

		function go(url) {
			if (left) return;
			left = true;
			window.location.href = url;
		}

		function setSubtitle(text, kind) {
			subtitle.textContent = text;
			subtitle.classList.remove('is-success', 'is-error');
			if (kind) subtitle.classList.add(kind);
		}

		function setSummary(text, isError) {
			summaryLabel.textContent = text;
			summary.classList.toggle('error', Boolean(isError));
		}

		function formatLatency(ms) {
			if (ms < 1000) return Math.round(ms) + ' ms';
			return (ms / 1000).toFixed(1) + ' 秒';
		}

		boot.routes.forEach(function (route, index) {
			const item = document.createElement('li');
			item.className = 'url-item';
			item.id = 'item-' + index;
			item.setAttribute('role', 'link');
			item.tabIndex = 0;
			const info = document.createElement('span');
			info.className = 'url-info';
			const line = document.createElement('span');
			line.className = 'url-line';
			const name = document.createElement('span');
			name.className = 'url-name';
			name.textContent = route.name || ('线路 ' + (index + 1));
			const host = document.createElement('span');
			host.className = 'url-host';
			host.textContent = route.url;
			const latency = document.createElement('span');
			latency.className = 'url-latency latency-checking';
			latency.id = 'latency-' + index;
			latency.textContent = '测速中';
			line.appendChild(name);
			info.appendChild(line);
			info.appendChild(host);
			item.appendChild(info);
			item.appendChild(latency);
			function openRoute() {
				const target = targetOf(route.url);
				window.open(target, '_blank', 'noopener,noreferrer');
			}
			item.addEventListener('click', openRoute);
			item.addEventListener('keydown', function (event) {
				if (event.key !== 'Enter' && event.key !== ' ') return;
				event.preventDefault();
				openRoute();
			});
			list.appendChild(item);
		});

		updateViewportFit();
		window.addEventListener('resize', updateViewportFit);
		if (window.visualViewport) window.visualViewport.addEventListener('resize', updateViewportFit);
		if (logo.complete && logo.naturalWidth > 0) logoWrapper.classList.add('is-logo-ready');
		else logo.addEventListener('load', function () { logoWrapper.classList.add('is-logo-ready'); }, { once: true });

		function paint(index, result) {
			const el = document.getElementById('latency-' + index);
			const item = document.getElementById('item-' + index);
			el.classList.remove('latency-checking');
			if (!result.ok) {
				el.textContent = result.reason === 'timeout' ? '超时' : '失败';
				el.classList.add('latency-poor');
				return;
			}
			item.dataset.ok = '1';
			el.textContent = formatLatency(result.latency);
			if (result.latency <= 1000) el.classList.add('latency-good');
			else if (result.latency <= 2000) el.classList.add('latency-fair');
			else el.classList.add('latency-poor');
		}

		function startCountdown() {
			const wait = Math.max(0, Number(boot.jumpDelay) || 0);
			const el = document.getElementById('countdown');
			if (!el || wait <= 0) return;
			const end = Date.now() + wait;
			logoWrapper.classList.add('is-counting');
			function tick() {
				const remain = end - Date.now();
				el.textContent = String(Math.max(0, Math.ceil(remain / 1000)));
			}
			tick();
			const timer = setInterval(function () {
				tick();
				if (Date.now() >= end) clearInterval(timer);
			}, 200);
		}

		function choose(index) {
			const route = boot.routes[index];
			const item = document.getElementById('item-' + index);
			item.classList.add('fastest');
			if (boot.routeMode === 'best' && !item.querySelector('.pick-tag')) {
				const tag = document.createElement('em');
				tag.className = 'pick-tag';
				tag.textContent = '最快';
				item.querySelector('.url-line').appendChild(tag);
			}
			const label = route.name || ('线路 ' + (index + 1));
			setSubtitle('即将跳转至：' + label, 'is-success');
			setSummary(boot.routeMode === 'best' ? '最快线路' : '命中线路', false);
			startCountdown();
			setTimeout(function () { go(targetOf(route.url)); }, boot.jumpDelay);
		}

		function checkRoute(url) {
			const start = Date.now();
			let settled = false;
			let pending = 2;
			const controller = new AbortController();
			return new Promise(function (resolve) {
				const timeoutId = setTimeout(function () {
					finish({ latency: boot.checkTimeout, ok: false, reason: 'timeout' });
				}, boot.checkTimeout);
				function finish(result) {
					if (settled) return;
					settled = true;
					clearTimeout(timeoutId);
					controller.abort();
					resolve(result);
				}
				function fail(error) {
					if (settled || (error && error.name === 'AbortError')) return;
					pending -= 1;
					if (pending === 0) finish({ latency: 9999, ok: false, reason: 'fail' });
				}
				function attempt(redirectMode) {
					fetch(url, {
						method: 'GET',
						mode: 'no-cors',
						redirect: redirectMode,
						cache: 'no-store',
						signal: controller.signal
					}).then(function () {
						finish({ latency: Date.now() - start, ok: true });
					}).catch(fail);
				}
				// 这些线路会立刻跳到随机子域名。只等第一条响应更不容易在手机上被整段跳转拖死；跟着跳转再试一次，两种里先成功的算可用。
				attempt('manual');
				attempt('follow');
			});
		}

		function resetRows() {
			boot.routes.forEach(function (route, index) {
				const item = document.getElementById('item-' + index);
				const el = document.getElementById('latency-' + index);
				delete item.dataset.ok;
				item.classList.remove('fastest');
				const tag = item.querySelector('.pick-tag');
				if (tag) tag.remove();
				el.className = 'url-latency latency-checking';
				el.textContent = '测速中';
			});
		}

		async function runOnce() {
			if (!boot.routes.length) return false;
			const results = new Array(boot.routes.length);
			let finished = 0;
			await Promise.all(boot.routes.map(async function (route, index) {
				const result = await checkRoute(route.url);
				results[index] = { index: index, latency: result.latency, ok: result.ok, reason: result.reason };
				finished += 1;
				paint(index, result);
				updateViewportFit();
				if (boot.routeMode !== 'best') {
					if (!hasWinner && result.ok) {
						hasWinner = true;
						choose(index);
					}
					return;
				}
				if (!hasWinner && finished !== boot.routes.length) {
					setSubtitle('已测完 ' + finished + '/' + boot.routes.length + '，等待其余线路后选择最快的一条', '');
				}
			}));
			if (hasWinner) return true;
			if (boot.routeMode !== 'best') return false;
			const candidates = results.filter(function (item) { return item && item.ok; });
			if (!candidates.length) return false;
			// 与 src/config.js 的 pickBest 一致：延迟最低，相同则用列表里更靠前的线路。
			candidates.sort(function (a, b) { return a.latency - b.latency || a.index - b.index; });
			hasWinner = true;
			choose(candidates[0].index);
			return true;
		}

		async function runTests() {
			const maxAttempts = 5;
			for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
				if (left) return;
				if (attempt > 1) {
					resetRows();
					setSubtitle('第 ' + attempt + '/' + maxAttempts + ' 次测速', '');
					setSummary('重新测速', false);
				}
				const found = await runOnce();
				if (found || left) return;
				if (attempt < maxAttempts) {
					setSubtitle('全部未连通，即将进行第 ' + (attempt + 1) + '/' + maxAttempts + ' 次测速', '');
					setSummary('重新测速', false);
					await new Promise(function (resolve) { setTimeout(resolve, 600); });
				}
			}
			setSubtitle('所有线路均不可达', 'is-error');
			setSummary('检测失败', true);
		}

		function inAppName() {
			const ua = navigator.userAgent || '';
			if (/MicroMessenger/i.test(ua)) return /wxwork/i.test(ua) ? '企业微信' : '微信';
			if (/\\bQQ\\/[\\d.]+/i.test(ua)) return 'QQ';
			return '';
		}

		function showInAppGuide() {
			if (!boot.inAppGuide) return false;
			const name = inAppName();
			const guide = document.getElementById('browserGuide');
			if (!name || !guide) return false;
			document.getElementById('guideApp').textContent = '当前在' + name + '内打开';
			guide.hidden = false;
			document.body.classList.add('guide-open');
			const copyButton = document.getElementById('copyUrl');
			copyButton.addEventListener('click', function () {
				const text = boot.externalUrl;
				function done() {
					copyButton.textContent = '已复制';
					copyButton.classList.add('is-done');
					setTimeout(function () {
						copyButton.textContent = '复制网址';
						copyButton.classList.remove('is-done');
					}, 1600);
				}
				function fallbackCopy() {
					const area = document.createElement('textarea');
					area.value = text;
					area.setAttribute('readonly', '');
					area.style.position = 'fixed';
					area.style.left = '-9999px';
					document.body.appendChild(area);
					area.select();
					try {
						document.execCommand('copy');
						done();
					} catch (error) {
						copyButton.textContent = '请长按上方网址复制';
					}
					area.remove();
				}
				if (navigator.clipboard && navigator.clipboard.writeText) {
					navigator.clipboard.writeText(text).then(done).catch(fallbackCopy);
				} else {
					fallbackCopy();
				}
			});
			return true;
		}

		if (!showInAppGuide()) runTests();
	`;
}
