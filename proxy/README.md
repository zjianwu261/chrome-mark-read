# MarkRead 手机版（PWA）坚果云 WebDAV 跨域代理

电脑上的 Chrome 扩展可以**直接连接坚果云**，不需要此代理。

手机版（PWA）运行在浏览器网页中，而坚果云 WebDAV 服务器不返回 CORS 响应头，因此需要部署一个极简的无状态边缘函数做透传转发（不存储任何账号、密码或文章数据；默认仅允许转发到 `dav.jianguoyun.com`）。

## 方式一：Cloudflare Workers（免费，1 分钟完成）

1. 打开 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Create Worker**。
2. 将本目录下的 `cloudflare-worker.js` 全文粘贴进去并点 **Deploy**。
3. 复制生成的 `https://<name>.<account>.workers.dev` 地址：
   - 直接填在手机版登录页的「跨域代理地址」栏；
   - 或写进 `source/src/pwa/config.ts` 的 `WEBDAV_PROXY_URL` 后重新构建，让所有用户免填。

## 方式二：腾讯云 EdgeOne Pages Functions（国内节点）

1. 将本目录下的 `edgeone-function.js` 放到 EdgeOne Pages 项目的 `functions/api/webdav.js`。
2. 部署后，将 `https://<你的域名>/api/webdav` 填进手机版登录页的「跨域代理地址」（或 `WEBDAV_PROXY_URL`）。

## 可选环境变量

- `ALLOWED_HOSTS`：允许转发的 WebDAV 主机名，逗号分隔，默认 `dav.jianguoyun.com`（若还要转发自建 NAS 可改为 `dav.jianguoyun.com,nas.example.com`）。
- `ALLOWED_ORIGIN`：允许调用的网页来源，默认 `*`，也可限定为你的 PWA 域名（如 `https://zjianwu261.github.io`）。
