# “留下一点痕迹”的后台

速写本最后一页，访客画的东西存在这里。它是一个很小的服务，用 Cloudflare 的免费档：Workers 负责收发，D1 是数据库。整个后台开在 Quinn 自己的 Cloudflare 账号里。

它可有可无。没有它，或者它坏了，网站其他部分照常，访客画的先留在自己的浏览器里。

## 第一次上线

1. 用自己的邮箱注册 [Cloudflare](https://dash.cloudflare.com/sign-up)，选免费的 Workers Free，不用填银行卡。
2. 双击这个文件夹里的 `setup.bat`。它会打开浏览器让你登录，然后自己建数据库、上线、生成审核密钥、把地址写进网站。
3. 把最后显示的密钥存进密码管理器，再回到上一层双击 `publish.bat`。

中途断了就再双击一次，做好的不会重来。

### 一步一步自己来

需要 [Node.js](https://nodejs.org/en/download) 22.19 或更新。在这个文件夹里打开终端，一行一行来：

1. 用自己的邮箱注册 [Cloudflare](https://dash.cloudflare.com/sign-up)，选免费的 Workers Free，不用填银行卡。
2. 安装工具并登录。登录在浏览器里完成，密码不会经过这里。
   ```
   npm ci
   npx wrangler login
   ```
3. 建数据库。它会问要不要写进设置，选 No，然后把显示的 `database_id` 填进 `wrangler.jsonc`，换掉那一串 0。
   ```
   npx wrangler d1 create leave-a-trace
   ```
4. 看一下 `wrangler.jsonc` 里的 `ALLOWED_ORIGINS`：是网站的地址，不带后面的路径，例如 `https://quinnmeleon.github.io`。有自己的域名就用空格隔开再加一个。
5. 上线，再设审核密钥。密钥至少 16 个字符，用密码管理器生成并保存，不要写进任何文件。
   ```
   npm run deploy
   npx wrangler secret put ADMIN_KEY
   ```
6. 把显示的 `https://leave-a-trace.….workers.dev` 填到编辑页“网站 → 留言后台的地址”，再照常更新网站。

`database_id` 不是密码，可以留在仓库里。密钥只存在 Cloudflare。

## 审核

打开 `https://leave-a-trace.….workers.dev/admin`，输入密钥。

- 默认**先审核再公开**：访客留下的先等着，点了“公开”才会出现在共享的页面上。去掉这个勾，就会直接出现。
- 隐藏：从页面上拿掉，还能放回来。只有隐藏的才能彻底删除。
- 去掉“接收新的留言”：暂停，访客看得到以前的，但不能再留。

一页放满就自动换新的一页，旧页留着，在速写本里可以往前翻。

## 防刷

每位访客 10 分钟最多 3 次、一天 12 次，所有人加起来一天 400 次。网址不能留。这些数字在 `src/worker.js` 开头。

不存姓名、邮箱、cookie 或 IP。为了数次数，IP 会变成每天都换、无法倒推的记号，两天后删除。

## 花不花钱

不花。免费档每天 10 万次请求、10 万行写入、500 万行读取，每个数据库最多 500 MB。超过当天的限度，它会停到第二天（UTC 0 点），不会收费；那段时间访客画的留在自己的浏览器里。只要不自己点升级，就不会变成付费。

## 备份和恢复

- **备份**：`npm run backup`，或在审核页点“导出备份”。得到一个 JSON 文件，存进 `backups/`，不会上传到 GitHub。一个月一次就好。
- **恢复**：审核页点“从备份恢复”，选那个文件。已经有的不会重复。
- **误操作**：7 天以内可以把整个数据库倒回某个时刻：
  ```
  npx wrangler d1 time-travel restore leave-a-trace --timestamp 2026-12-25T10:00:00Z
  ```

## 搬家

备份的 JSON 里是每一笔的坐标，不是图片，读法在 `../src/app/trace-data.js`。换账号：在新账号里重做“第一次上线”，再放回备份。换平台：`src/worker.js` 只用了普通的 SQL（SQLite），约 280 行，换一个数据库就能用。

## 关掉

- 只是不放在网站上：编辑页“网站”里去掉“放在速写本最后”。
- 彻底删除，先备份：
  ```
  npx wrangler delete
  npx wrangler d1 delete leave-a-trace
  ```

## 在自己电脑上试

```
npm test        自动检查，用临时的数据库
npm run dev     在本机运行；先把 .dev.vars.example 复制成 .dev.vars
```

---

_In English: an optional Cloudflare Worker with a D1 database, in Quinn’s own account, on the free plan. Visitors can only add; everything waits for approval by default. Set-up: `npm ci`, `npx wrangler login`, `npx wrangler d1 create leave-a-trace` (put the id into `wrangler.jsonc`), `npm run deploy`, `npx wrangler secret put ADMIN_KEY`, then the address goes into `content/trace.json`. Moderation at `/admin`. Backup: `npm run backup`. Limits checked 25 December 2026: [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/limits/)._
