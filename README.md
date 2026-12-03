# 姚斐瑜 · 个人简历

互动简历网站，包含自适应的复古 CRT 桌面、开机动画及音效、职业经历，以及中英文简历下载。

- [在线简历](https://coastal-personal-desk.singletiger128.chatgpt.site/)
- `index.html` 是网站入口，`profile.js` 存放简历内容，`assets/` 存放图片、字型、开机音效和两份 PDF。
- `works/sound-dance.html` 是《声音起舞》的独立页面。加载 3D 模型需要联网，声音互动需要 HTTPS 或 localhost 和麦克风权限。
- 下载 `resume-offline.html` 即可在浏览器中离线浏览简历及下载 PDF。

在仓库根目录启动静态文件服务器，即可预览源码版。

```sh
python -m http.server 8000
```

然后在浏览器打开 `http://localhost:8000`。
