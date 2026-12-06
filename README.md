# 线路网关

基于 [Blog-CDN-Gateway](https://github.com/yyhhkya/Blog-CDN-Gateway) 的 Cloudflare 线路页。访客打开页面后，浏览器会同时测全部线路，再按后台选的策略跳转。

## 两种跳转

- **首个可用即跳转**：和原项目一样。所有线路同时开始测，第一条连上的线路等待「跳转延迟」后打开。后面的结果还会显示，但不再改目的地。
- **全部测完后择优**：同样是同时测。等每条线路结束或超时后，在能打开的线路里选延迟最低的一条。延迟相同，用列表里更靠前的那条。

「可用」沿用原项目的浏览器测法：请求完成就算连上，超时或网络失败算不可用。浏览器跨域读不到对方真实的 HTTP 状态码，所以这里不是在判断 HTTP 200。延迟是访客自己的网络，不是 Cloudflare 机房到目标站的延迟。

「跳转时带上当前访问路径」适合博客镜像：访问 `/posts/hello` 会打开 `https://线路/posts/hello`。发布页只进入固定网址时，把这个选项关掉。

## 本地预览

```bash
cp .dev.vars.example .dev.vars
npm test
npm run preview
```

打开 `http://127.0.0.1:8788/admin`。`.dev.vars` 里的 `ADMIN_PASSWORD` 只在本机生效。

## 用 GitHub Actions 部署

仓库里的 `.github/workflows/deploy.yml` 会在推送到 `main` 时部署，也可以在 GitHub 的 Actions 页面手动点 **Run workflow**。

先在仓库的 **Settings → Secrets and variables → Actions** 添加三个密钥：

| 密钥 | 从哪里拿 |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | [API Tokens](https://dash.cloudflare.com/profile/api-tokens) 里创建。权限需要 **Account · Workers Scripts · Edit** 和 **Account · Workers KV Storage · Edit** |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 首页右侧的 Account ID |
| `ADMIN_PASSWORD` | 后台登录密码。留空时不会覆盖已经设置过的密码 |

然后把这个目录作为仓库根目录推上去。第一次运行会自动创建名为 `GATEWAY_KV` 的 KV，再部署 Worker `go-home-nav`。

部署完成后打开 `https://go-home-nav.<你的子域名>.workers.dev/admin`。如果账号还没开通过 `workers.dev` 子域名，到 Workers 概览里启用一次。自定义域名在该 Worker 的 **Settings → Domains & Routes** 里添加。

本机直接部署可以用 `npx wrangler login`，然后 `npm install && npm run deploy`。KV 仍建议交给上面的 Action 创建，避免把账号里的 namespace id 写进仓库。

未在后台点保存之前，仍可使用原来的环境变量：`URLS`、`ROUTE_MODE`（`first` 或 `best`）、`KEEP_PATH`、`JUMP_DELAY`、`CHECK_TIMEOUT`、`NAME`、`TITLE`、`BEIAN`、`ICO`、`PNG`、`IMG`、`ADS`、`BOT_PROXY`。后台保存后以 KV 为准。`ADMIN_PATH` 可把后台从 `/admin` 改到别的路径。

本目录不包含上游示例线路。第一次打开会提示还没有配置线路，避免未修改就跳到别人的站点。

## 许可

MIT。上游版权归 CMLiussss，见 `LICENSE`。
