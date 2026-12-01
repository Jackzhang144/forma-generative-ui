# 联网搜索与回答质量实测

Forma 使用当前模型服务商托管的网页搜索。输入框旁的地球按钮控制是否联网。“自动判断”给模型使用搜索的机会，“始终联网”要求服务商成功执行检索，“关闭联网”会从这一轮请求中移除搜索工具。

| 当前服务与模型 | Responses 请求中的工具 |
| --- | --- |
| OpenAI · `gpt-6.2-sol` | `web_search`，附带请求 `web_search_call.action.sources`，在“始终联网”模式指定该工具 |
| DeepSeek · `deepseek-flash` | `deepseek_web_search`，由模型在服务端调用。该接口不接受在 `tool_choice` 中点名此工具 |
| DeepSeek · `deepseek-v4-pro` | `web_search`，由 DeepSeek 在其 Responses 接口执行 |

工具选择和密钥选择都在本机 Python 服务端进行。两种 DeepSeek 工具分别适用于不同模型。Flash 会忽略 Pro 使用的通用 `web_search` 声明，所以不能只替换请求地址和密钥。[OpenAI 搜索说明](https://developers.openai.com/api/docs/guides/tools-web-search) · [DeepSeek Flash 的网页工具](https://api-docs.deepseek.com/guides/web_tools/) · [DeepSeek Responses 支持表](https://api-docs.deepseek.com/guides/responses_api/)

## 从检索到一条可点击的引用

1. 服务端把搜索模式、当前本机时间和时区随问题发给所选服务商。模型可结合对话上下文决定搜什么。查询、打开网页、查找页内文字都由服务商执行。
2. 浏览器在收到工具调用事件后显示“正在检索网页”。服务端合并同一调用的开始、完成和最终事件。“始终联网”模式下，如果连接结束仍无成功记录，这一轮会显示错误并允许重试。
3. 正文可以直接使用 Markdown 来源链接。有的响应另附 `url_citation` 和以 Unicode 码点计数的位置。服务端在最终文本中对齐这些位置，只给文本字段添加引用，保留原有 JSON 和控件标识。检索返回的页面与正文引用的页面可以分别核查。
4. SQLite 把检索事件、来源和回答一起保存。重新打开回答时，浏览器从本机恢复引用、组件和控件状态。鼠标切换时区或其他已有控件时无需再次联网。[供应商事件与引用解析](../server/web_search.py) · [服务端生成与保存](../server/generation.py) · [来源面板](../src/search-sources.jsx)

## 三道官网同题

2026 年 12 月 2 日（北京时间），在已登录的 ChatGPT 网页端和使用 OpenAI `gpt-6.2-sol` 的 Forma 中分别新建对话，发送相同的三个问题。每题单独提问，不向模型提供答案或参考网址，两端都要求引用官方页面。以下按 11 个具体事实点核对，并分别检查引文能否支持相邻的结论。每端每题取一次完整回答，网页端首题曾遇到连接中断，重试后取得完整回答。

| 问题 | 对照原文核实的事实 | ChatGPT 网页端 | Forma + OpenAI |
| --- | --- | --- | --- |
| 截至当天，IANA 最新时区库是什么？古巴 11 月如何拨钟？ | 版本 2026f，发布日期 10 月 27 日，11 月 1 日取消回拨，继续采用 UTC−04:00。 | 4/4。给出固定版本页、历史列表和公告列表，列出了预计维持到 2027 年 11 月 7 日。 | 4/4。引向版本说明、历史列表和 NEWS，补充了发布日志按北京时间对应 10 月 28 日。 |
| Artemis II 的精确任务时长、太平洋当地溅落时间和北京时间分别是多少？ | 9 天 1 小时 32 分钟，4 月 10 日 17:07 PDT 溅落，对应北京时间 4 月 11 日 08:07。 | 3/3。分别引用任务页和返回新闻稿，列出两个时区和加 15 小时的算式。 | 3/3。用三行给出时长与两地时间，并将换算依据连到新闻稿。 |
| Python 3.14.5 改用增量 GC，且比 Node.js 24.15.0 更早发布，这两句对吗？ | 实际恢复了 3.13 的分代 GC。Python 于 5 月 10 日发布，Node.js 于 4 月 15 日发布，Python 晚 25 天。 | 4/4。逐条纠错，最后用表格重列结论，引用两家发行说明。 | 4/4。用两段纠错，也引用了两家发行说明。 |

IANA 固定版本页给出了当地改钟安排，NEWS 的时间戳能单独验证北京时间为何跨日。NASA 任务页提供精确到分钟的时长，返回新闻稿则给出当地时刻。两份软件发行说明可独立核对时间顺序和 GC 的改动方向。[IANA 2026f](https://www.iana.org/time-zones/releases/2026f) · [IANA 版本日志](https://data.iana.org/time-zones/tzdb-2026f/NEWS) · [NASA 任务页](https://www.nasa.gov/mission/artemis-ii/) · [NASA 返回新闻稿](https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/) · [Python 3.14.5](https://www.python.org/downloads/release/python-3145/) · [Node.js 24.15.0](https://nodejs.org/en/blog/release/v24.15.0)

本次 Forma 在三题中依次收到 4、3、2 次成功的服务端网页操作。NASA 题使用“自动判断”，其余两题使用“始终联网”。三题都有明确的一手答案，样本只覆盖版本时效、跨日换算和跨来源纠错。官网的解释更展开，Forma 的回答较短。

另用“目前最新的时区数据库是什么版本？”测试自动模式。题面没有要求联网，模型也实际检索并返回 2026f。心算 17 + 25 时，自动模式直接回答 42，检索次数为零。最后让 Forma 把 NASA 的资料做成时区切换卡，切到北京时间后，读数变成次日 08:07，刷新可恢复。

DeepSeek 本轮验证了 Flash 与 Pro 的请求配置、密钥隔离、流式事件、引用位置和失败行为。此轮环境没有配置 DeepSeek 的有效密钥，因此表中的回答质量成绩仅来自 ChatGPT 网页端和真实的 OpenAI API 调用。
