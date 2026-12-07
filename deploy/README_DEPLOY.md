# Love Chat (`oracle-arm` 部署与上线指南)

本仓库基于开源 Telegram Web A（`Ajaxy/telegram-tt`）Fork 改造，内置：
- **免代理直连网关**：Nginx `/tg-ws/<dc>/<apiws*>` 反向代理 Telegram Web DC WebSocket。
- **Love Chat 品牌与 iOS PWA**：暖白纸飞机双色图标、Standalone Manifest、iOS Web Push 防静默吊销兜底。
- **情侣专属精简模式**：默认严格白名单（伴侣、小窝群、专属 Bot、收藏夹与 `777000` 验证码），隐藏 Stories、频道、归档、文件夹与广告推广。

---

## 1. 准备 `TELEGRAM_API_ID` 与 `TELEGRAM_API_HASH`

1. 使用你的主力 Telegram 账号登录 [https://my.telegram.org](https://my.telegram.org)（如遇地区网络限制需在本地代理下访问一次该网页）。
2. 点击 **API development tools**，填写应用名称（如 `LoveChat`）与短名（如 `lovechat`，Platform 选 `Web` 或 `Other`）。
3. 获取 `App api_id`（纯数字）与 `App api_hash`（32 位十六进制字符串）。
4. 在目标部署目录（如 `~/docker/chat/.env`，权限设为 `600`）参考 `.env.example` 填入：
   ```env
   TELEGRAM_API_ID=你的数字ID
   TELEGRAM_API_HASH=你的32位HASH
   APP_TITLE=Love Chat
   APP_NAME=Love Chat
   BASE_URL=https://chat.amarantosy.com/
   WS_PROXY_PATH=/tg-ws
   VAPID_KEY=
   COUPLE_ALLOWED_IDS=
   COUPLE_ALLOWED_USERNAMES=amarantosbot,love_diary_pzyzjq_bot,hermes_amarantosyy_bot,collect_amarantos_bot
   ```

> **关于 Web Push（`VAPID_KEY`）**：Telegram Web A 通过 `TG_VAPID_KEY` 向官方注册 `token_type=10` Web Push 订阅。若不配置 `VAPID_KEY`，应用在前台与多端同步完全正常；若需要离线推送，可在部署上线后配合自签或实测 Telegram 对自定义 `api_id` 的 Web Push 策略再填入 `VAPID_KEY` 重建镜像。

---

## 2. 在 `oracle-arm` 构建与启动容器

```bash
mkdir -p ~/docker/chat
# 将仓库同步或克隆至 ~/docker/chat 并写入 .env (chmod 600 .env)
cd ~/docker/chat
docker compose build
docker compose up -d
curl -fsS http://127.0.0.1:8096/health
```

---

## 3. `oracle-arm` 三步上线清单

遵循 `oracle-arm/docs/DEV_RULES.md` 规范：

1. **Tailscale Serve HTTPS（内网直连兜底 `:18096`）**：
   ```bash
   sudo tailscale serve --bg --https=18096 http://127.0.0.1:8096
   tailscale serve status
   ```
2. **Cloudflare Tunnel 加速（`https://chat.amarantosy.com`）**：
   - 因前端采用 Telegram 官方账号登录（含手机号验证码 + 二步验证），豁免 Cloudflare Access 登录墙。
   - 在隧道 `oracle-arm`（`6a789c93-5f31-4ae7-bf7a-5f3fe6022b5e`）新增 Ingress：`chat.amarantosy.com` → `http://127.0.0.1:8096`。
   - 在 `amarantosy.com` DNS 创建 Proxied CNAME 记录：`chat` → `6a789c93-5f31-4ae7-bf7a-5f3fe6022b5e.cfargotunnel.com`。
3. **登记统一门户**：
   - 编辑 `~/docker/portal/config/services.yaml`，添加 `Love Chat` 卡片指向 `https://chat.amarantosy.com`（`container: love-chat`，`siteMonitor: http://100.90.167.97:8096/health`）。
   - 同步更新 `oracle-arm` 仓库的 `SERVER_STATUS.md`、`CHANGELOG.md` 并执行 `./scripts/sync-snapshot.sh`。
