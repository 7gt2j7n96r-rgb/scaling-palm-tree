# PageKit 云端版

[访客网站](https://7gt2j7n96r-rgb.github.io/scaling-palm-tree/)　·　[网站后台](https://7gt2j7n96r-rgb.github.io/scaling-palm-tree/?admin=1)　·　[旧浏览器草稿](https://7gt2j7n96r-rgb.github.io/scaling-palm-tree/?local=1)

访问后台时输入管理密钥。只有站点所有者持有这把密钥。不要把密钥写进源码、图片地址、模板、数据表或仓库。每次登录有效期为 12 小时，共用设备上请在项目菜单中退出。

## 编辑和发布

- 编辑器会自动保存云端草稿。更改标题、字体、图片、背景和表格后，先预览，再点「发布」和「确认发布」。公开网址保持不变，无需重新构建网站。
- 手工表格与绑定的云端数据表都随页面一起发布。隐藏组件和素材库中未使用的图片不会进入公开版本。所有可见页面及公开表格均可被访客读取。连接外部 API 只使用允许跨域读取的公开地址。
- 访客新开或刷新网址即可读取当前版本。已打开且在前台的标签页每 20 秒检查一次版本，切回标签页也会检查。
- 后端配置中的留言开关、限流和成功提示保存后立即生效。后台只展示最近 500 条留言，可导出备份。访客无法读取留言列表。
- 如需迁移旧稿，用原浏览器打开旧草稿，在项目菜单导出模板 JSON，在后台导入。共享数据表需在「后端配置」单独导出和导入。确认内容后再发布。
- 旧版本冲突时先导出未保存模板，再刷新后台。草稿请求上限约 12 MB，云表上限 2 MB、40 列、1000 行。

## 维护

GitHub Pages 的 gh-pages 分支提供静态应用，Supabase PostgreSQL 保存页面、数据、留言和会话。客户端的 src/config.mjs 只含项目地址和公开密钥。数据库限制匿名调用者只能读取公开版本、提交留言及尝试登录。管理密钥只在登录时提交，后端只保存摘要。登录会话仅在当前标签页使用。

数据库定义见 [db/schema.sql](db/schema.sql)。正式数据库已完成迁移和初始化。此文件只用于新建环境，迁移不会附带数据或管理密钥。新环境需单独初始化 pagekit.owner 的密钥摘要和 pagekit.documents 中的 draft、table、site、settings 四条记录。更换管理密钥时应同时清空旧登录会话。

使用 Node.js 22.13 或更高版本。在云端版目录运行以下命令。

```sh
npm ci
npm test
npm run build
```

测试默认使用示例数据。设置 PAGEKIT_LIVE_CHECK=1 可增加匿名只读检查。dist/studio.js 和 dist/studio.css 是云端版前端，dist/editor.js 和 dist/editor.css 仅用于访问旧浏览器草稿。修改源码后，将 dist 目录内容同步到 gh-pages 分支根目录。

[Supabase 免费计划](https://supabase.com/pricing)提供 500 MB 数据库空间。免费项目连续一周不活跃可能暂停，可在 Supabase 控制台恢复。请定期导出模板、共享表格和留言备份。
