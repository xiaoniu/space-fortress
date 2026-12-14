# 太空堡垒 · 暮环前哨

**简体中文** · [English](README.en.md)

一款可以离线玩的 3D 防守游戏。守住冰原前哨，切换三种炮台抵挡五波虫群，迎战最后的棘冠虫后。

![太空堡垒主界面](docs/images/title.jpg)

| 第一波 · 刃足虫逼近 | 第五波 · 虫后登场 |
| :---: | :---: |
| ![冰原上的刃足虫群](docs/images/level.jpg) | ![棘冠虫后与紫翼蜂](docs/images/wave5.jpg) |

## 开始游戏

下载 [太空堡垒.html](太空堡垒.html)，用支持 WebGL 2 的浏览器打开即可。支持中英文切换，手机建议横屏游玩。

- **电脑**　移动鼠标瞄准，按住左键连射，用数字键 1–3 或滚轮切换炮台，按 Esc 暂停。
- **触屏**　按住并滑动射击，轻点底部武器栏切换炮台。

## 本地开发

使用 Node.js 22，依次运行 `npm ci`、`npm test`、`npm run build`，即可在根目录生成离线游戏。

[玩法、模型与测试指南](docs/guide.md) · [Three.js 许可](THREE-LICENSE.txt)
