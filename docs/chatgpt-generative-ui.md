# ChatGPT 网页端的生成式 UI 是怎么画出来的

把滑块从 128 拖到 176，页面上的数字、色块和十六进制色值一起变化。这期间模型工作了几次？在一次独立的 ChatGPT 网页端实验中，Network 从头到尾只记录到一条生成请求。拖动之后多出来的是一条保存控件值的请求。要复现这种体验，可以把问题拆成三步：**生成时传来什么、浏览器如何解释它、交互后哪些数据需要保存**。

本文中的网页端记录来自 2026 年 12 月 1 日的 Chrome DevTools。灰度与灯塔分别在新对话中测试。浏览器能看到交付给客户端的数据和实际 DOM，模型原始采样与服务端的转换过程仍不可见。下文明确标出 Forma 自己选择的协议和运行方式，方便读者对照源码。

## 一次生成请求里有什么

打开 F12 → Network，在新对话里要求“做一个 0 到 255 的灰度滑块，初始值为 128，同时显示色块和十六进制色值”。本次生成的响应类型为 `text/event-stream`。把事件中的增量合并后，同一条回复有几种表示。

| 浏览器实际收到的位置 | 本次观测到的内容 |
| --- | --- |
| `/message/content/parts/0` | 正文增量中出现状态声明和带属性的界面标签。 |
| `/message/metadata/model_dil_v2/code` | 面向运行器的代码发生替换，出现调用 `DIL.render` 的表示。 |
| `/message/metadata/model_dil_v2/constants` | 常量随事件追加，可以和界面代码一同观察。 |
| `/message/metadata/model_dil_v2/fallbackMarkdown` | 同条回答还分段下发一份可阅读的 Markdown。 |

灰度回复的正文开头包含这一小段状态声明：

```text
{@body const [gray,setGray]=DIL.useState(128)}
```

后面的滑块把变动交给 `setGray`，读数和填充颜色引用 `gray`。这解释了一个值如何驱动多个可见元素。F12 可以还原客户端收到的文本与代码，无法据此确定这两种表示中的哪一种由模型直接采样，也无法还原官网的系统提示词。

## 从流式更新到屏幕上的滑块

Elements 中能找到一个标题为 `DIL execution sandbox`、尺寸为 0 × 0 的 iframe。可见滑块却在正文 `[data-dil-response]` 容器中。结合当次加载的宿主与渲染器模块，可以看到宿主用 `MessageChannel` 与运行器通信，接收完整组件树或树的更新。React 按节点的 `type`、`props`、`children` 选择组件，再递归渲染。运行逻辑与可见元素分处两侧。[运行器入口](https://cdn.platform.openai.com/deployments/dil/v15/runner.html) · [当次宿主模块](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/async/557325.70e32ed98a.js) · [当次渲染器模块](https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/async/656837.fb8f03b743.js)

```mermaid
sequenceDiagram
    participant S as 网页端生成服务
    participant H as 对话宿主
    participant R as DIL 运行器
    participant V as 正文中的组件
    S-->>H: 流式传入界面代码、常量和备用文字
    H->>R: 交付界面程序
    R-->>H: 组件树或更新
    H->>V: 渲染滑块和色块
    V->>H: 用户调整灰度
    H->>R: 分发交互
    R-->>H: 受影响的界面更新
    H->>V: 显示新数值和颜色
    H->>S: 保存本条回答的视图状态
```

以发送测试问题为零点，0.50 秒时出现空的回答容器，2.22 秒时出现首批 4 个带 `data-d-component` 的组件，2.69 秒时已能找到初值为 128 的滑块，5.03 秒时记录到 15 个带标记的元素。这是一次请求的时间线，可用于理解先后顺序。

拖到 176 时，滑块值变为 176，文本变为 `#B0B0B0`，SVG 矩形的 `fill` 变为 `rgb(176,176,176)`。另有一次含 176 的 `dil/view_state` POST 返回 200。重新打开同一测试对话，数值与色块均被恢复。三个现象分别说明了本次实验的局部重绘、独立保存和跨页面恢复。

## Forma 的模型原始回复

Forma 可通过 OpenAI 或 DeepSeek 官方的 Responses API 生成回答。本文的实测使用 `gpt-6.2-sol`。两家服务共用同一份界面协议，模型按要求输出 NDJSON，也就是一行一个 JSON 对象。下面三行是刻意缩短的教学示例。另附一次真实模型生成的[完整概率测验原文](examples/probability-quiz.ndjson)，包括它写的题目、四个选项、答案和解释。

```ndjson
{"id":"board","parent":"root","type":"card","props":{"title":"光束角度"}}
{"id":"angleControl","parent":"board","type":"slider","props":{"label":"角度","bind":"angle","default":25,"min":0,"max":90,"step":1}}
{"id":"beam","parent":"board","type":"svg","props":{"label":"可旋转的光束","markup":"<svg viewBox='0 0 100 70'><path transform='rotate({{-angle}} 20 40)' d='M20 40 L85 32 L85 48 Z' fill='gold'/></svg>"}}
```

试着顺着一个值读这段数据。第二行把滑块当前值命名为 `angle`。第三行定义的三角形以 (20, 40) 为支点。浏览器把 `{{-angle}}` 替换成当下的负角度，25° 时填入 `-25`。前端已经有卡片和滑块的绘制代码，模型只需描述两者的关系。普通文字回答可以只交付一条 `{"type":"intro","text":"…"}`。

1. **先把网络碎片拼成对象。** 上游的 `response.output_text.delta` 可能只带半个 JSON 字符串。Python 的 `Records.feed` 累积未完成的片段，解析出完整对象才向下游交付。父节点先出现，子节点就有明确的挂载位置。[流解码与生成](../server/generation.py) · [模型输出约定](../server/protocol.txt)
2. **按条校验和呈现。** 服务检查类型、ID 唯一性、父节点和属性，每条回答最多接受 240 个节点、12 层嵌套。已接受的内容写入 SQLite，再通过本地 SSE 发送。前端先收到 `start`，随后可以收到 `intro`、`node`，最后收到 `finish`。有节点时服务还用节点生成 `fallback` 文字版。遇到中断时，已接收的内容和中断状态均可保留。[服务入口](../serve.py) · [备用文字](../server/reading.py)
3. **在浏览器计算。** Web Worker 用 jsep 把表达式解析成语法树，按支持的运算符和函数求值，组装组件树。React 将节点映射为 HTML 控件、SVG、图表或 KaTeX。模型交付的表达式只在该求值器支持的范围内执行。[Worker](../src/runtime.worker.js) · [渲染器入口](../src/widgets.jsx)
4. **把即时反馈与保存分开。** 用户交互先改变当前回答的状态。浏览器把同一回答的字段变动合并，约 160 毫秒后 PATCH 到 `/api/messages/{id}/state`。尚未确认保存的字段暂存在浏览器，服务端合并更新到 SQLite。这样拖动可以连续重绘，刷新仍可恢复上次保存的值。[浏览器同步逻辑](../src/api.js) · [持久化逻辑](../server/store.py)

| 对照点 | 本次 ChatGPT 网页端观测 | Forma 的实现选择 |
| --- | --- | --- |
| 界面描述 | DIL 状态、标签、运行器代码与常量 | 模型逐行生成节点与受限表达式 |
| 隔离计算 | 隐藏 iframe 与消息通道 | Web Worker 与消息传递 |
| 可见结果 | 宿主渲染器把组件树绘入回答 | React 映射本地注册的节点 |
| 备用文字 | 网页端流中有 `fallbackMarkdown` | Python 根据已接受节点生成文字版 |
| 状态恢复 | 实测视图状态单独保存，重开后恢复 | 字段增量由本地服务写入 SQLite |

## 模型怎样自己画 SVG

灯塔实验只指定小岛、海浪、扇形光束、画面文字“LUMA 17”和角度滑块，坐标和形状留给模型。网页端响应流里陆续出现了 `<path>` 的坐标和 `<text>` 的内容。最终可见的元素是一个 `<img>`，其 `src` 是编码过的 SVG 图片。解码后得到 `viewBox="0 0 360 310"`、23 个 path 和 5 个渐变。将角度从 25° 调到 26°，光束的变换从 `rotate(-25 124 104)` 变为 `rotate(-26 124 104)`，生成请求数量保持不变。

同样的提问在 Forma 中得到一份 3,874 字符的 SVG 模板，有 30 个 path 和 4 个渐变。模型自己选了另一组坐标。Worker 根据控件值展开模板；浏览器将独立 SVG 文档序列化为图片地址。画面中光束的变换从 `translate(277 143) rotate(-25)` 更新到 `translate(277 143) rotate(-26)`。可以下载静态导出，用文本编辑器搜索 `LUMA 17`、`<path` 或 `rotate(-25)` 来核对。[模型生成的 SVG](assets/lighthouse.svg) · [SVG 序列化](../src/svg.js) · [图形渲染](../src/charts.jsx)

同一实现也处理普通 Markdown 回答中的内嵌 SVG、SVG 图片链接和 SVG 代码块。代码块支持在预览和源码之间切换。结构化的 `vector.elements` 仍有单独的绘制路径，前三行小例子展示的是模型自由编写图形的方式。

## 组件变多，提示词会有多长

如果每次都发送全部组件定义，每增加一个组件，每次请求都会增加相应的输入 token。Forma 把字体、间距、鼠标悬停等实现留在前端，只把“当前问题可能要用的组件及其属性”告诉模型。常用基础节点直接写在协议里，问题关键词、显式组件名和上一轮用过的类型决定附上哪些额外说明。比如“航班”会带入行程组件，而“出一道题”优先带入学习组件。[按需选择的实现](../server/catalog.py)

如果仍缺信息，模型可先输出 `{"type":"lookup","names":["media","motion"]}`。服务补齐所选说明，再请模型回答原问题。一轮最多补查两次。长对话另有上下文预算：最多查看最近 12 条消息，为较早或过大的界面保留节点与绑定摘要。组件目录和聊天历史的长度分别管理。[上下文与补查循环](../server/generation.py)

下面是开发过程中用同一组问题做的历史输入计数，当时尚未增加自绘 SVG 的提示。每个数字包含首轮指令和用户提问，当前版本或不同措辞会有变化。

| 首轮问题 | 发送 148 项说明 | 按需发送 |
| --- | ---: | ---: |
| 概率小测验 | 3,258 token | 399 token |
| RGB 混色器 | 3,274 token | 489 token |
| 机场与日期选择 | 3,266 token | 539 token |

补查有实际成本。另一次请求显式补查媒体和动效，耗用两次调用，输入分别为 398 与 959 token，合计 1,357 token。检查器的事件页可查看当轮可用的用量。这些数值测量的是 Forma，官网采用哪种提示词策略仍未知。

## 网页外观与组件覆盖

普通聊天外壳决定侧栏、气泡和输入框的位置。可在 Elements → Computed 中查看字号、行高和内边距，在 Layout 或设备模拟器中复测视口。下表中的数值在当次深色网页端与本地复刻中分别核对过，单位为 CSS 像素。

| 视口与元素 | 网页端实测 | Forma 复测 |
| --- | --- | --- |
| 桌面 1155 × 987，图标栏 / 侧栏 / 正文宽度 | 52 / 351 / 640 | 52 / 351 / 640 |
| 同一桌面对话，三行问题的气泡宽 × 高 | 448 × 98 | 448 × 98 |
| 同一桌面对话，底部输入框宽 × 高 | 640 × 52 | 640 × 52 |
| 同一桌面新对话，输入框上边缘 / 高度 | 450 / 87 | 450 / 87 |
| 手机 393 × 852，底部输入框宽 × 高 | 361 × 87 | 361 × 87 |

正文使用系统字体，字号 16 px、行高 26 px。用户气泡圆角 22 px、上下内边距 10 px、水平内边距 16 px。改变视口、字体或对话内容都会影响换行。布局与主题可直接从 CSS 阅读。[聊天外壳样式](../src/chat-shell.css)

当次网页端渲染器登记了 121 个名称，其中 4 个用于内部边界、上下文或客户端注入。其余 117 个条目在 Forma 都有相应实现。本机 148 个注册类型包含自有节点、别名和结构节点。名称覆盖描述的是这个版本的映射，交互细节与云端能力仍有差异，例如航班查询使用本地数据、地图为示意图、文档为静态 HTML 子集。核对示例时，同时看节点名称、实际控件和产生的状态变化。[基础组件定义](../server/components.json) · [扩展组件定义](../server/reference.json)

<details>
<summary>展开 117 个登记名称与分类</summary>

| 类别 | 本地有对应实现的网页端名称 |
| --- | --- |
| 布局（18） | `bento`、`box`、`card`、`carousel`、`carousel-item`、`carousel-media-item`、`col`、`divider`、`flow`、`flow-item`、`form`、`grid`、`grid-item`、`pressable`、`row`、`spacer`、`stack`、`stack-item` |
| 文字与表格（21） | `badge`、`blockquote`、`bold`、`caption`、`code`、`excerpt`、`italic`、`label`、`list`、`list-item`、`markdown`、`math`、`strikethrough`、`table`、`table-cell`、`table-row`、`table-section`、`text`、`text-only-markdown`、`title`、`underline` |
| 控件与弹层（18） | `button`、`checkbox`、`chip-input`、`date-picker`、`full-height-popover`、`host-modal`、`input`、`native-menu`、`popover`、`popover-content`、`popover-trigger`、`radio`、`radio-group`、`segmented-control`、`select`、`slider`、`textarea`、`tooltip` |
| 图形与图表（8） | `chart`、`pie-chart`、`plot-overlay`、`plot-surface`、`plot-tooltip`、`recording-waveform`、`segmented-bar-chart`、`svg` |
| 动效（14） | `animate`、`animate-group`、`animate-item`、`celebration`、`flashcard-flip`、`loading`、`loading-block`、`loading-indicator`、`lottie`、`pulse-indicator`、`reveal`、`shimmer-text`、`swipe-stack`、`transition` |
| 媒体与宿主外观（15） | `automation-goal-card`、`citation-pill`、`favicon`、`html-view`、`icon`、`image`、`learning-course-icon`、`learning-course-reminder-time-picker`、`legacy-map-thumbnail`、`link`、`page-editable-image`、`page-snapshot-prose`、`read-only-html-view`、`search-image`、`youtube` |
| 行程（23） | `flight-airport-autocomplete`、`flight-airport-name`、`flight-airport-picker`、`flight-booking-continue`、`flight-calendar-modal`、`flight-leg-toggle-icon`、`flight-native-airport-picker`、`flight-native-date-label`、`flight-native-row-transition`、`flight-passenger-popover`、`flight-result-filters`、`flight-results-anchor`、`flight-results-filter-control`、`flight-results-scroll`、`flight-row-details`、`flight-row-header`、`flight-search-controls`、`flight-search-preference`、`flight-search-submit`、`flight-selection-layout`、`flight-selection-metadata`、`flight-selection-region`、`flight-stage` |

</details>

## 用 F12 自己验证

| 步骤 | 在 ChatGPT 新建的实验对话中 | 在 Forma 中 |
| --- | --- | --- |
| 1. 记录生成 | 在发送前打开 Network，按 `mime-type:text/event-stream` 筛选，查看 EventStream 的正文和元数据增量。 | 生成新回答时打开 `/api/generate`，核对 `start`、`node`、`finish`。离线示例已预置，可从下一步开始。 |
| 2. 定位画面 | Elements 中搜索 `[data-dil-response] [data-d-component="slider"]`，展开实际控件并记录当前值。 | 查看 `[data-component="slider"]` 下的范围输入框。对照检查器“描述”页的 `bind`。 |
| 3. 改一个值 | 拖动滑块，检查文字、实际颜色和视图状态请求；对比前后生成请求的数量。 | 打开灰度示例，拖动后查看 PATCH 的变化字段和显示值。 |
| 4. 验证恢复 | 重开自己的实验对话，记录恢复后的值。 | 刷新同一示例，确认控件值和相应图形同时恢复。 |

读者可以只记录事件种类、控件值和测量结果。公开文档中复现这些实验，无需导出带有账号、会话或认证信息的网络归档。
