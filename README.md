# Forma · 对话里的生成式 UI

向模型提一个问题，它可以回一段话，也可以画一幅图，给图配上能拖动的滑块。Forma 是一个可在本机运行的学习项目。打开回答的检查器，可以从模型交付的组件描述，一直看到浏览器画出的元素和保存的控件值。

![拖动角度滑块，模型绘制的灯塔光束随之旋转](docs/assets/lighthouse-drag.gif)

GPT-6.2 Sol 写出了这座灯塔、海浪和光束的 SVG 路径。动图录自实际组件：滑块从 25° 拖到 5°，再调到 62° 并回到起点，浏览器每次只更新光束的角度。[查看静态 SVG](docs/assets/lighthouse.svg) · [阅读实现原理](docs/chatgpt-generative-ui.md#模型怎样自己画-svg)

## 在本机运行

需要 Python 3.9 或更新版本。仓库附带前端、字体和示例，首次试用只需三条命令。

```sh
git clone https://github.com/Jackzhang144/forma-generative-ui.git
cd forma-generative-ui
python3 serve.py
```

打开 [本机工作台](http://127.0.0.1:8765/)。12 个内置示例可以直接打开。填写和预览学习单支持离线操作，发送后生成下一条回答需要配置 API 密钥。

| 想看什么 | 动手做一次 |
| --- | --- |
| [观测实验台](http://127.0.0.1:8765/#example-observatory) | 勾选、筛选或删除清单行，横滑浏览天体卡，或在倒计时运行中刷新页面。 |
| [互动学习单](http://127.0.0.1:8765/#example-study) | 点击“举个例子”直接提问，或填好主题与分钟数，点“发出学习单”发送预览中的两行文字。 |
| [灰度与半调](http://127.0.0.1:8765/#example-gray) | 拖动灰度滑块，对比连续色块与黑白网点，再刷新观察数值是否保留。 |
| [波形与振幅](http://127.0.0.1:8765/#example-wave) | 切换正弦波和方波，调节频率，观察曲线。 |
| [组件图鉴](http://127.0.0.1:8765/#example-catalog) | 试用排版、控件、图表和学习组件。 |
| [网页样式图鉴](http://127.0.0.1:8765/#example-styles) | 切换主题、图表样式、弹层，或选择示例行程。 |

服务仅监听回环地址。聊天与控件值保存在仓库内的 `.data/forma.sqlite3`，该目录由 Git 忽略。更换端口或数据目录可以运行 `python3 serve.py --port 8766 --data-dir .data/experiment`，然后使用新端口打开页面。点击分享会复制指向本机服务的链接。

## 配置 API 密钥

内置示例可以离线使用。要生成新回答，先为选定的服务创建 API 密钥，再任选下面一种配置方式。

| 服务 | 密钥变量 | 默认模型 |
| --- | --- | --- |
| [OpenAI 密钥管理](https://platform.openai.com/api-keys) | `OPENAI_API_KEY` | `gpt-6.2-sol`，账户或兼容服务需有该模型的调用权限 |
| [DeepSeek 密钥管理](https://platform.deepseek.com/api_keys) | `DEEPSEEK_API_KEY` | `deepseek-flash`，可用 `DEEPSEEK_MODEL=deepseek-v4-pro` 切换 |

### 方式一：使用电脑的环境变量

在 macOS 或 Linux 的 Bash / Zsh 中，可以用下面的命令输入 DeepSeek 密钥。输入时终端会隐藏字符，按回车确认。

```sh
export FORMA_PROVIDER=deepseek
read -rs DEEPSEEK_API_KEY
export DEEPSEEK_API_KEY
python3 serve.py
```

使用 OpenAI 时，将第一行改为 `export FORMA_PROVIDER=openai`，后面两处变量名改成 `OPENAI_API_KEY`。这些设置对当前终端及其启动的进程有效。在 Windows 上，可搜索“编辑账户的环境变量”，在**用户变量**中新建相应的密钥变量和 `FORMA_PROVIDER`，填好后打开新的终端，进入仓库并运行 `py serve.py`。

### 方式二：使用仓库中的本地配置文件

将仓库根目录的 `.env.example` 复制为 `.env`，用文本编辑器打开并填写。macOS / Linux 可运行 `cp .env.example .env`；PowerShell 可运行 `Copy-Item .env.example .env`。如果已有 `.env`，直接编辑现有文件。

```dotenv
# 使用 DeepSeek
FORMA_PROVIDER=deepseek
DEEPSEEK_API_KEY=在这里粘贴你的密钥
```

使用 OpenAI 时，文件内容改为：

```dotenv
FORMA_PROVIDER=openai
OPENAI_API_KEY=在这里粘贴你的密钥
```

保存后启动或重启 `python3 serve.py`。服务启动时读取仓库根目录的 `.env`，同名环境变量优先。真实的 `.env` 已被 Git 忽略，密钥仅在 Python 服务端使用。公开的[配置模板](.env.example)中密钥值为空。

**服务选择规则**：显式指定 `FORMA_PROVIDER` 时使用该服务。省略时，只有 DeepSeek 密钥就选 DeepSeek，两种密钥都有则默认 OpenAI。DeepSeek 固定使用官方 Responses 端点；`OPENAI_BASE_URL` 仅用于修改 OpenAI 的 API 根地址，程序会追加 `/responses`。[DeepSeek 官方 Responses 文档](https://api-docs.deepseek.com/guides/responses_api/)

**验证配置**：打开本机工作台，在左下角的工作区菜单查看当前模型。新建对话，输入“画一座灯塔，用滑块调整光束角度”。收到可操作的回答即表明请求已完成；配置错误会显示在该条回答中。

## 联网搜索

输入框旁的地球按钮有三种模式。默认“自动判断”让模型决定什么时候查资料。“始终联网”要求本轮收到服务商的成功检索记录。“关闭联网”适合只使用题面材料的任务。这个选择会在当前浏览器中保存。

联网搜索沿用上面配置的 API Key。只配 DeepSeek 时，Flash 使用 DeepSeek 的 `deepseek_web_search`，Pro 使用其 Responses `web_search`。只配 OpenAI 时，GPT-6.2 Sol 使用 OpenAI 的 `web_search`。两种密钥都配置时沿用 `FORMA_PROVIDER` 的选择，默认 OpenAI。自定义 OpenAI 兼容地址需要支持 Responses 的搜索工具才能联网。[OpenAI 网页搜索](https://developers.openai.com/api/docs/guides/tools-web-search) · [DeepSeek 网页工具](https://api-docs.deepseek.com/guides/web_tools/) · [DeepSeek Responses 模型支持](https://api-docs.deepseek.com/guides/responses_api/)

例如，问“联网查 NASA，Artemis II 在太平洋当地几点溅落？换算成北京时间是哪天？”生成时会显示检索进度，可以点正文引用核对原文，也可以展开“网页来源”查看服务商返回的页面。回答和来源会一起保存在本机。[两端同题实测](docs/web-search.md)

## 看懂一条回答

1. 打开内置示例或生成一条回答，从回答下方的“…”打开“检查器”。“描述”页显示组件记录和保存的控件值，“事件”页显示生成和补查组件说明的时间线。
2. 对照一次真实的概率测验输出。四行 JSON 分别给出开场白、卡片、题目和提示。题目与提示引用同一张卡片作为父节点。选项、正确答案与解析来自模型，按钮和弹层由前端绘制。[查看原始 NDJSON](docs/examples/probability-quiz.ndjson)
3. 打开 Chrome DevTools 的 Network，在示例中拖动滑块，查看单独的状态保存请求。需要研究生成过程时，先开始记录，再用新对话提问。两条数据链的对照、官网测量和复查步骤见[生成式 UI 技术文档](docs/chatgpt-generative-ui.md)。
4. 在学习单里输入主题和时长，点发送后，查看聊天里新增的用户气泡。它会保留换行，输入框里原有的草稿也会保留。[官网按钮实测与模型输出示例](docs/chatgpt-generative-ui.md#从回答里的按钮发出下一条消息)

生成时可以先读已经到达的文字，再看到卡片展开、表格逐行出现。技术文档用并排截图对照了官网与 Forma 的同一组灰度控件，并附有流式录屏。[查看样式对照与流式动图](docs/chatgpt-generative-ui.md#组件外观和流式动效实测)

互动数据图支持折线与柱状切换、独立隐藏系列、逐项查询与差值。技术文档给出了真实模型输出的简化示例，以及同一张图在已登录网页端和 Forma 中的尺寸。[图表的生成与渲染](docs/chatgpt-generative-ui.md#可切换系列的数据图表)

## 复刻范围

本机注册了 150 个节点类型。已登录网页端当次加载的渲染器中，有 117 个显示、交互和结构名称能与本地对应。对六组同题进行两端实测后，清单、倒计时和轮播可以实际操作，专用数学教学块、学习卡换题行为和复杂长回复仍有差异。能力清单逐项记录了操作结果和待补行为。[六组实测与缺口清单](docs/generative-ui-capabilities.md) · [分类目录与样式测量](docs/chatgpt-generative-ui.md#网页外观与组件覆盖)

Forma 是独立复现实验。行程使用本地样本，地图为可选点的示意图，部分侧栏入口仅展现外观。新回答的内容和绘图取决于模型当次输出。

## 修改项目

前端源码在 `src/`，组件协议、生成服务与存储在 `server/`。修改前端后执行以下命令，再刷新浏览器。修改 Python 或协议文件后重启服务。

```sh
npm ci
npm run build
```

[贡献与维护说明](AGENTS.md) · [前端依赖的许可声明](public/assets/THIRD-PARTY.txt) · [网页外壳使用的图标资源出处](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/icons-d505e2c5d3a73c38.svg)
