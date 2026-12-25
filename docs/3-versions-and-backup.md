# 版本、备份、搬家、删除

## 回到以前的版本

- **刚改错**：`.history/` 里有编辑页存下的旧文件，按时间排列。放回 `content/` 里同样的位置就行。
- **已经上线**：GitHub Desktop → History，右键点那次改动 → **Revert Changes in Commit**，再 Push origin。旧版本不会丢，它只是多记一次“改回去”。要改回好几次，从最新的一次开始。

每次 Commit 都是一个完整的版本，永远能回去。

## 备份

GitHub 上有一份，电脑上有一份。再复制一份到移动硬盘，就算其中两份坏了也还在。

复制整个文件夹就可以。想小一点，跳过 `node_modules/`、`dist/`、`.local/`、`.cache/`，这些都能重新生成。

GitHub 上没有 `local-only/`（隐藏的作品和开场动画的原图），所以电脑上这一份要自己备份。

作品原件一直在别的文件夹里，这里只有给网站用的图。原件要另外备份。

访客留下的痕迹不在这里，备份方法见 [留言后台](../trace-backend/README.md)。

## 在新电脑上恢复

1. 把备份的文件夹复制过去；或者在 GitHub Desktop 里选 File → Clone repository。
2. 安装 Node.js，双击 `edit.bat`。

## 导出和搬家

- **整个网站**：运行 `npm run build`，`dist/` 就是完整的网站，放到任何能放网页文件的服务都能用。先在编辑页“网站”里写好新的网址。
- **只要内容**：`content/` 里全是普通的 JSON 和 JPG，不依赖这个网站也能读。
- **换仓库或换账号**：GitHub 仓库的 Settings → General 里有 Transfer ownership。

## 永久删除

1. 先备份。
2. Settings → Pages → Unpublish site，网站下线。
3. Settings → General 最下面 → **Delete this repository**。
4. 用了留言后台的话，按它的说明删除数据库。

别人可能已经复制过公开的仓库或网页，搜索引擎也会留一阵子。删除仓库不会删掉这些副本。

## 谁拥有什么

- 仓库、网址、域名、留言数据库都开在 Quinn 自己的账号里。
- 不需要把密码、验证码或 token 给任何人。请人帮忙时，用 Settings → Collaborators 加对方的账号，结束后移除。
- 网站不依赖 Claude、ChatGPT、Figma 或任何一位开发者。它们都可以换掉，网站照样运行和更新。
