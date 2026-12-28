# 文件怎么写

给想直接改文件的人、其他开发者和其他 AI。平时用编辑页就够了，它写的就是这些文件。
For developers and other AI tools. The editor writes these same files.

## 一件作品 A work

`content/works/<category>/<id>/work.json`，图片放在同一个文件夹。`id` 等于文件夹名，也是网址 `/works/<id>/`，定了就不改。

```json
{
  "id": "example-work",
  "title": { "en": "Example Work", "zh": "示例作品" },
  "date": "2026",
  "medium": { "en": "Pencil on paper", "zh": "纸本铅笔" },
  "size": "29.7 × 21 cm",
  "text": { "en": "…", "zh": "……" },
  "credits": { "en": "…", "zh": "……" },
  "hidden": false,
  "tags": [],
  "images": [
    {
      "file": "01-example.jpg",
      "kind": "work",
      "caption": { "en": "Dark version", "zh": "深色版本" },
      "alt": { "en": "What the picture shows", "zh": "画面里有什么" }
    }
  ],
  "films": [
    {
      "file": "film.mp4",
      "small": "film-small.mp4",
      "still": "01-example.jpg",
      "length": "1:16",
      "title": { "en": "…", "zh": "……" }
    }
  ]
}
```

- 文字写成 `{ "en", "zh" }`；两种语言一样就写一个字符串。没有的字段直接不写。
- `images[0]` 是封面。`"full": true` 让一张图占满整行。
- `kind`：
  - 算作品 counted: `work` `photograph` `drawing` `poster` `illustration` `study`
  - 不另外计数 not counted: `panel` 分图、`version` 版本、`detail` 局部、`view` 实物图、`still` 静帧、`documentation` 现场记录、`process` 过程
- `films`：把 95 MB 以内的 mp4 放进文件夹用 `file`，或者用 `url`（YouTube、Vimeo、Google Drive）。`small` 是给手机的小一号文件（可空），`captions` 是字幕（.vtt，可空）。`still` 是 `images` 里的一张。两部以上时每部写 `title`。
  - 压法（ffmpeg；大的 1080，手机的 720，去掉拍摄信息，能边下边播）：
    `ffmpeg -i 原片 -map 0:v:0 -map 0:a:0 -map_metadata -1 -vf "scale=-2:1080:flags=lanczos,format=yuv420p" -c:v libx264 -preset slow -crf 24 -maxrate 4500k -bufsize 9000k -c:a aac -b:a 160k -movflags +faststart film.mp4`
    手机的把 `1080` 换成 `720`，`4500k` / `9000k` 换成 `2300k` / `4600k`，文件叫 `film-small.mp4`。
- 一张图下面要有一小段话，写进那张图的 `text`（`{ "en", "zh" }`）。
- `parts`：一件作品内容多的时候分成几段，例如《交错呼吸》的“明暗与转动”“搭建与悬挂”“光与色”。
  `"parts": [{ "id": "light", "title": { "en": "…", "zh": "……" }, "text": { "en": "…", "zh": "……" } }]`，再在图片或影片里写 `"part": "light"`，它就排到那一段里。没有写 `part` 的在最上面。超过两段时，页面旁边自动出现可以点的目录。
  一段里的图想自己排（有大有小、并排或上下叠），再写 `"rows": [["a.jpg", "b.jpg"], ["c.jpg", ["d.jpg", "e.jpg"]]]`：每个方括号是一行，里面再套一个方括号就是上下叠成一列。这一段的每张图都要正好出现一次。例子见《人工生命世界》。
- `"kind": "process"` 的图排成一条小图。它们不算进作品的张数，也不会被洗衣机甩出来。文字只用 Quinn 自己写过的话，不替 Quinn 编。
- 数字作品（`works/digital/`）多用三个字段，别的类别也能用：
  - `how`：“如何体验”，一小段（`{ "en", "zh" }`），放在介绍下面。
  - `links`：能打开的地址。没有公开地址就不写。
  - `steps`：“发展过程”，按时间排，每一步是 `{ "id": "two", "title": { "en", "zh" }, "text": { "en", "zh" }, "date": { "en", "zh" } }`，图片写 `"step": "two"` 就排进那一步。它在页面最下面，默认收起来，点箭头打开；页面上方只放作品现在的样子。
- 同名的“无题”靠 `id` 区分，例如 `untitled-2026-08-25`。

## 其他文件 The other files

| 文件 File      | 内容 What is in it                                                                                                                                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `archive.json` | 类别 → 系列 → 作品 id，顺序就是网站的顺序。系列可以有 `title` `parent` `date` `medium` `text` `credits`。`"hidden": true` 隐藏整个类别。没写进来的作品会排在它那个类别的最后。`front` 是作品索引页最上面、被树根抓住的那几幅，写作品 id 或系列 id，顺序就是出现的顺序：第一个最大，系列会带出里面的几张；位置由 `tools/roots.mjs` 自动排，电脑和手机各一套。`moved`：两件作品合并或改了地址时写 `{ "旧 id": "新 id" }`，旧网址会自动跳到新的。`held` 是只在本机 `local-only/` 里的作品，编辑页自己维护。 |
| `home.json`    | `drum`：滚筒里的图（`content/drum/`）、点开的作品、里外的大小；`emblems`：类别页左边的图；`chameleon`：变色龙会经过的作品。                                                                                                              |
| `site.json`    | 名字、`url`（空着时由 GitHub 自动填）、`indexable`（是否让搜索引擎收录）、联系方式、About。                                                                                                                                              |
| `words.json`   | 界面上的每一个字。                                                                                                                                                                                                                       |
| `tags.json`    | `{ "tags": [{ "id": "body", "title": { "en": "Body", "zh": "身体" } }] }`                                                                                                                                                                |
| `music.json`   | `links`：官方平台的链接。`tracks`：已经拿到授权的音频，放在 `content/music/`，写 `{ "file", "title", "artist" }`。永远不会自动播放。                                                                                                     |
| `trace.json`   | 最后一页的共享速写：`enabled`，以及后台地址 `endpoint`。空着时只存在访客自己的浏览器里。                                                                                                                                                 |

## 网站怎么建出来 How the site is made

`tools/build.mjs` 读 `content/`（`content.mjs`），把图片做成 480 / 1080 / 2200 三种宽度的 WebP（`images.mjs`），用模板写出每一页的完整 HTML（`pages.mjs`）。英文在根目录，中文在 `/zh/`。没有框架，浏览器直接运行 `src/app/` 里的模块。

- 每一页关掉 JavaScript 也能读、能点。互动是后来加上去的：`main.js` 接管链接和换页，`drum.js` 首页，`threads.js` 类别页的线，`roots.js` 作品索引页的树根，`vine.js` 首页甩出来的作品过几秒被“作品索引”长出的线缠住、拽进去，缩小挂在字下面（等几秒看 `drum.js` 的 `STAY`，没人碰时多久自己甩一个看 `IDLE`，挂几件、挂在哪看 `vine.js` 开头的 `PLAN`），`veins.js` 作品索引页的枝怎么走，`branch.js` 枝怎么画（几股铅笔线绞在一起，拐弯处压重；首页的枝也用它），`rope.js` 共用的铅笔线，`book.js` `trace.js` 速写本，`about.js` About 的下探，`pet.js` 光标，`crack.js` 导航字裂开，`skin.js` 蓝绿紫的配色，`ear.js` 点“听”打开的卡片，`sprout.js` 这时从字里长出来的花苞和它吐出的小虫（几只、多久，看文件里 `plan` 那张时间表），`zoom.js` 放大，`arrive.js` 第一次进站的动画（树长出来、人钻出来、吐出眼睛）。`people.js` 是首页的小人，`visit.js` 是其他页偶尔探出来的小人：想让它们来得多一点或少一点，改 `visit.js` 开头的 `FIRST` 和 `NEXT`（秒数），首页的在 `people.js` 里 `due =` 那一行。
- About 里线条的扭动由 `tools/squirm.mjs` 在生成网站时从画本身算出来，换了 Clues to Myself 的图会自动重算。扭动的幅度是 `about.js` 里 `alive` 那一行的 `0.0062`。
- 所有地址都是相对的，所以放在 `/`、`/quinnmeleon/` 或别的域名都能用。
- 系统设置了“减少动态效果”时，互动变成静止或直接完成。
- `npm run build -- --preview` 做一个单页版本，给只有一个网址的地方用。

## 规矩 House rules

1. 不编造。作品信息、展览、奖项、经历、意图只能来自 Quinn；没有就不写。Never invent facts about the work or the artist.
2. “待确认”之类的备注不写进 `content/`，它会公开。No internal notes in `content/`.
3. 中英文都写，互不混排。Always both languages, never mixed on one page.
4. 原件不进这个仓库；私人照片、日记、密钥、电脑路径也不进。`local-only/` 不要加进 Git。No originals, private material, keys or local paths.
5. 不给作品加开源许可。No open-source licence.
6. 不要未经 Quinn 同意就推送、上线、改域名或开付费服务。Never push, publish, change domains or turn on paid services without Quinn’s consent.
7. 改完运行 `npm run check`，要全部通过。`npm run check` has to pass.
