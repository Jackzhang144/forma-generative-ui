# Forma · 对话里的生成式 UI

向模型提一个问题，它可以回一段话，也可以画一幅图，给图配上能拖动的滑块。Forma 是一个可在本机运行的学习项目。打开回答的检查器，可以从模型交付的组件描述，一直看到浏览器画出的元素和保存的控件值。

![GPT-6.2 Sol 自行绘制的小岛灯塔，光束角度为 25 度](docs/assets/lighthouse.svg)

上图是一次真实生成的静态导出。模型写出了塔身、海浪和光束的 SVG 路径。在对话界面拖动滑块，浏览器便会重算光束的旋转角度。[查看 SVG 源文件](docs/assets/lighthouse.svg) · [阅读这次实验](docs/chatgpt-generative-ui.md#模型怎样自己画-svg)

## 在本机运行

需要 Python 3.9 或更新版本。仓库附带前端、字体和示例，首次试用只需三条命令。

```sh
git clone https://github.com/Jackzhang144/forma-generative-ui.git
cd forma-generative-ui
python3 serve.py
```

打开 [本机工作台](http://127.0.0.1:8765/)。10 个内置示例可以离线操作，也可以直接打开下表中的页面。

| 想看什么 | 动手做一次 |
| --- | --- |
| [灰度与半调](http://127.0.0.1:8765/#example-gray) | 拖动灰度滑块，对比连续色块与黑白网点，再刷新观察数值是否保留。 |
| [波形与振幅](http://127.0.0.1:8765/#example-wave) | 切换正弦波和方波，调节频率，观察曲线。 |
| [组件图鉴](http://127.0.0.1:8765/#example-catalog) | 试用排版、控件、图表和学习组件。 |
| [网页样式图鉴](http://127.0.0.1:8765/#example-styles) | 切换主题、图表样式、弹层，或选择示例行程。 |

**生成自己的回答**需要让启动服务的终端带有环境变量 `OPENAI_API_KEY`，并使用有权调用 `gpt-6.2-sol` 的 API 账户。服务默认请求 OpenAI Responses API。兼容服务可通过 `OPENAI_BASE_URL` 指定 API 根地址，程序会在末尾追加 `/responses`。启动后再修改环境变量需要重启服务。在新对话里可以试一句“自己用 SVG 画一座海上灯塔，用滑块控制光束角度”。

服务仅监听回环地址。聊天与控件值保存在仓库内的 `.data/forma.sqlite3`，该目录由 Git 忽略。更换端口或数据目录可以运行 `python3 serve.py --port 8766 --data-dir .data/experiment`，然后使用新端口打开页面。点击分享会复制指向本机服务的链接。

## 看懂一条回答

1. 打开内置示例或生成一条回答，从回答下方的“…”打开“检查器”。“描述”页显示组件记录和保存的控件值，“事件”页显示生成和补查组件说明的时间线。
2. 对照一次真实的概率测验输出。四行 JSON 分别给出开场白、卡片、题目和提示。题目与提示引用同一张卡片作为父节点。选项、正确答案与解析来自模型，按钮和弹层由前端绘制。[查看原始 NDJSON](docs/examples/probability-quiz.ndjson)
3. 打开 Chrome DevTools 的 Network，在示例中拖动滑块，查看单独的状态保存请求。需要研究生成过程时，先开始记录，再用新对话提问。两条数据链的对照、官网测量和复查步骤见[生成式 UI 技术文档](docs/chatgpt-generative-ui.md)。

## 复刻范围

本机注册了 148 个节点类型，包含布局、表格、表单、图表、动效、媒体、行程和模型自绘 SVG。一次网页端渲染器抽样中辨认出的 117 个显示、交互和结构条目均有本地对应实现。普通聊天的侧栏、气泡、输入框与 Markdown 单独用 CSS 绘制。技术文档附有分类清单、桌面与移动视口的实测尺寸，以及样式覆盖边界。[查看实测与覆盖范围](docs/chatgpt-generative-ui.md#网页外观与组件覆盖)

Forma 是独立复现实验。行程使用本地样本，地图为可选点的示意图，部分侧栏入口仅展现外观。新回答的内容和绘图取决于模型当次输出。

## 修改项目

前端源码在 `src/`，组件协议、生成服务与存储在 `server/`。修改前端后执行以下命令，再刷新浏览器。修改 Python 或协议文件后重启服务。

```sh
npm ci
npm run build
```

[贡献与维护说明](AGENTS.md) · [前端依赖的许可声明](public/assets/THIRD-PARTY.txt) · [网页外壳使用的图标资源出处](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/icons-d505e2c5d3a73c38.svg)
