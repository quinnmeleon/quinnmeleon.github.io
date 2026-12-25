# 放到 GitHub Pages

网站放在 Quinn 自己的 GitHub 账号里，用免费的 GitHub Pages。密码和验证码不要给任何人，包括 AI。

- 网址 <https://quinnmeleon.github.io/>
- 仓库 <https://github.com/quinnmeleon/quinnmeleon.github.io>

**平时更新只看下一节。** “从头再放一次”是换账号或重建时才用的。

## 每次更新

双击 `publish.bat`。它先检查，没通过就什么都不发；通过了会列出要公开的文件，写一句改了什么，按回车。几分钟后网站自动更新。

第一次会自己连上仓库，并让你在浏览器里登录 GitHub。电脑上还没有 Git 的话，先装 [GitHub Desktop](https://desktop.github.com) 并登录。也可以在 GitHub Desktop 里做：左下角写一句话，点 **Commit to main**，再点 **Push origin**。

如果检查没通过，网站保持原来的样子。[Actions 页](https://github.com/quinnmeleon/quinnmeleon.github.io/actions)里会写出原因。

## 先知道三件事

- 免费的 GitHub Pages 要用**公开仓库**。所有人都能看到仓库里的文件和以前的版本。隐藏的作品在 `local-only/`，不会进去。
- 上线前双击 `check.bat`，最后一行是“全部通过”再继续。
- 仓库建好以后，在第 3 步之前，网站不会出现在网上。

## 从头再放一次

1. 用自己的账号登录 [github.com](https://github.com)，安装 [GitHub Desktop](https://desktop.github.com) 并登录。
2. 在 GitHub Desktop 里选 File → Add local repository，选这个文件夹。它会说这里还不是仓库，点 **create a repository**，License 保持 None，点 Create repository。然后点 **Publish repository**：
   - Name 写 `quinnmeleon.github.io`，网址就是 `https://quinnmeleon.github.io/`。写别的名字，比如 `archive`，网址就是 `https://quinnmeleon.github.io/archive/`。两种都能用。
   - 去掉“Keep this code private”的勾。
3. 在 github.com 打开这个仓库：Settings → Pages → Build and deployment → Source 选 **GitHub Actions**。
4. 打开仓库的 Actions 页，左边选“Publish the site”，点 Run workflow。之前自动跑的那一次会失败，因为 Pages 还没打开，不用管。
5. 几分钟后变成绿色的勾。网址在 Settings → Pages 里。

不想让搜索引擎收录，在编辑页的“网站”里去掉“允许 Google 等搜索引擎收录”，再更新一次。

## 自己的域名

域名要用自己的名字注册。以 `www.example.com` 为例：

1. 仓库 Settings → Pages → Custom domain，填 `www.example.com`，保存。
2. 在卖域名的网站加一条记录：类型 CNAME，名称 `www`，指向 `quinnmeleon.github.io`。
   如果要用不带 www 的地址，加四条 A 记录：`185.199.108.153`、`185.199.109.153`、`185.199.110.153`、`185.199.111.153`。
3. 等 Settings → Pages 里的 **Enforce HTTPS** 能勾了就勾上，最多要等 24 小时。
4. Actions → Publish the site → Run workflow，让网站里的地址换成新的。
5. 用了留言后台的话，把新地址也加进 `trace-backend/wrangler.jsonc` 的 `ALLOWED_ORIGINS`，再部署一次后台。

## 免费的限度

GitHub 的规定：网站不超过 1 GB，每月流量大约 100 GB，每次上线要在 10 分钟内完成，单个文件不超过 100 MB。`check.bat` 会告诉你现在用了多少。

## 暂时下线

仓库 Settings → Pages，在“Your site is live at”旁边的 ⋯ 里选 **Unpublish site**。重新上线就再跑一次 Run workflow。

---

GitHub 的说明 Official guides：[Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) · [Unpublishing](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site)
