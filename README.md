# Quinnmeleon

Quinn 的个人网站和创作档案。
The website and working archive of Quinn.

网址 Address: <https://quinnmeleon.github.io/>

这是一个静态网站：没有必须的数据库、付费服务或外部平台，任何能放网页文件的地方都能打开它。
It is a static site. It needs no database, paid service or platform, and runs anywhere plain files can be served.

## 开始 Start

1. 安装 [Node.js](https://nodejs.org/en/download) 的 LTS 版本，只需要一次。Install the LTS version of Node.js once.
2. 双击 `edit.bat`。第一次会下载两个工具，大约一分钟。Open `edit.bat`.
3. 浏览器会打开编辑页。改动自动保存，网站几秒后跟着更新。The editor opens in the browser and saves by itself.

| 双击 Open     | 命令 Command           | 做什么 What it does                                                                             |
| ------------- | ---------------------- | ----------------------------------------------------------------------------------------------- |
| `edit.bat`    | `npm start`            | 编辑页，加上本机的网站 The editor and the site on this computer                                 |
| `preview.bat` | `npm run preview`      | 看上线后的样子 The site exactly as it goes online                                               |
| `check.bat`   | `npm run check`        | 上线前检查：链接、双语、图片、有没有泄露的信息 Links, both languages, pictures, nothing private |
| `publish.bat` | `npm run publish-site` | 检查，通过了就发到网上 Checks, then sends the changes online                                    |
|               | `npm run build`        | 只生成 `dist/`，也就是完整的网站文件 Only builds `dist/`, the finished site                     |

Mac 或 Linux：在这个文件夹里先运行 `npm ci`，再用上面的命令。On a Mac or Linux, run `npm ci` once, then the commands above.

## 平时就四步 The usual four steps

改 `edit.bat` → 看 `preview.bat` → 查和发 `publish.bat` → 打开网址看一眼。
Edit, preview, publish (it checks first), then look at the site.

用 ChatGPT、Codex 或别的 AI 帮忙：让它先读 [AGENTS.md](AGENTS.md)。Other AI tools start with AGENTS.md.

## 说明 Guides

1. [更新内容](docs/1-update.md)：作品、速写、影片、首页、About。Changing the content.
2. [放到 GitHub Pages](docs/2-put-online.md)：第一次上线、以后更新、自己的域名。Putting it online.
3. [版本、备份、搬家、删除](docs/3-versions-and-backup.md)。Versions, backup, moving, removing.
4. [文件怎么写](docs/4-content-files.md)：给想直接改文件的人、其他开发者和其他 AI。For developers and other AI tools.
5. [“留下一点痕迹”的后台](trace-backend/README.md)：可选，单独上线。The optional service behind the last sketchbook spread.

## 文件夹 Folders

```
content/          全部内容 Everything a visitor sees
  works/<类别 category>/<id>/   一件作品一个文件夹：work.json 和图片 One folder per work
  archive.json    类别、系列和顺序 Categories, series and order
  home.json       首页滚筒 The drum
  site.json       名字、About、联系方式、搜索设置 Name, About, contact, search setting
  words.json      按钮和提示 Every word of the interface
  tags.json  music.json  trace.json   about/  drum/
src/              样式、互动、字体、图标 Styles, scripts, fonts, icons
tools/            建站、编辑页、检查 Build, editor, checks
trace-backend/    留言后台 The small service for shared drawings
docs/             说明 Guides
AGENTS.md         给 AI 和开发者的说明 For AI tools and developers
local-only/       隐藏的作品，只在 Quinn 的电脑上，不进 GitHub Hidden works, never on GitHub
.github/          推送到 GitHub 后自动上线 Publishes after every push
```

`dist/`、`.local/`、`.cache/`、`node_modules/` 都是自动生成的，删掉也没关系。`.history/` 是编辑页留下的旧版本，只在这台电脑上。
These folders are made by the tools and may be deleted. `.history/` keeps earlier versions on this computer only.

## 版权 Copyright

作品、文字、照片、影片和设计归 Quinn 所有，没有开放任何许可。见 [COPYRIGHT.md](COPYRIGHT.md)。
All rights reserved. No licence is given for the artworks, texts, photographs, films or design.
