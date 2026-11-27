# 上传与发布

## 更新到 GitHub

仓库就在工作区目录里，改完执行：

```powershell
cd "C:\Users\88937\Documents\deepseek-harness\default-workspace\dsh-linglong-beautify-repo"
git add -A
git commit -m "说明这次改了什么"
git push
```

改完 `client.js` 或 `index.js` 之后，本地 DSH 里要**重启一次插件**才能生效：设置 › 插件 里停用再启用，或者重启 DSH。已安装的是目录软链，源码改动会跟着走。

## 重新打包 tgz

改完代码要发新版时，用 DSH 自带的 node/pnpm 打包：

```powershell
$node = 'C:\Users\88937\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$pnpm = 'C:\Users\88937\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs'
& $node $pnpm --dir . pack --pack-destination .\dist
```

`dist/*.tgz` **已经提交进仓库**（学另外两个玲珑插件的做法，方便别人直接下载装），所以打完包记得 `git add -A` 一起提交。不想让仓库带二进制的话，把 `dist/` 加进 `.gitignore` 并把已跟踪的删掉。

## 发 npm（可选）

包名 `dsh-linglong-beautify`：

```
npm login
npm publish --access public
```

发布后别人直接：

```
plugin_manager install_bundle dsh-linglong-beautify
```

**注意**：改包名时必须同时改 `client.js` 里的模块 id（`id: 'dsh-linglong-beautify'`）、`cordis.patch.yml` 里的 `name`、以及 Host 路由前缀，否则设置页签和设置读写都会失效。

## 安装后要验证什么

1. **Plugins** 里有「玲珑美化」，图标和描述正常，详情图能显示。
2. **设置 › 插件 › 玲珑美化** 页签出现，显示真实的设置文件路径。
3. 换一套配色，界面立刻变（亮色 / 深色都要看）。
4. 关掉「侧栏小花」，侧栏 logo 回到原样；再打开，换回四瓣小花。
5. 调花瓣数量 / 速度，效果立刻变；系统开「减少动态效果」时花瓣消失。
6. 重启 DSH 后，配色和装饰还是你选的那套（存在 `~/.dsh/linglong-beautify.json`）。
7. 停用插件，颜色和 logo 都还原。

## 版本历史

- `0.2.0` 三套配色（晨樱 / 月白 / 青瓷）、设置页、侧栏小花、花瓣数量与速度、Host 侧设置持久化；去掉会压字的窗框装饰。
- `0.1.0` 首次公开：一组主题 token 覆盖 + 柔光、纸纹和角落小花。
