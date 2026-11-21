# 个人工作台

一个支持安装到主屏幕的个人执行看板，记录饮食、运动、学习、护肤和体重。

- [打开在线工作台](https://lc123549.github.io/my-bento-workbench/)
- iOS：在 Safari 中打开，点「分享」→「添加到主屏幕」。Android：在 Chrome 菜单选择「安装应用」或「添加到主屏幕」。

## 本地开发

需要 Node.js 24。

```sh
npm ci
npm run dev
npm test
npm run build
node --test tests/pwa-build.test.mjs
```

## 数据与部署

本公开仓库仅用于发布网站代码。应用无需 Token 即可本地使用。若要跨设备同步，请在应用设置里连接**单独的私有仓库**，并使用仅对此仓库有 Contents 读写权限的 GitHub 细粒度令牌。不要将 Token、打卡记录或备份提交到本公开仓库。

GitHub Pages 的发布来源为 GitHub Actions。推送到 `main` 后，工作流会验证并发布 `dist/`。
