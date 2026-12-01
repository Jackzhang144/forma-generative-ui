# Forma 仓库维护说明

本项目面向想理解对话式生成界面的读者，使用 Python 标准库提供本地 HTTP 与 SQLite 服务，浏览器使用 React 和 Web Worker。下面的说明适用于整个仓库。

## 从哪里改

| 改动 | 入口 |
| --- | --- |
| 服务选择、环境变量与 .env | `server/config.py`、`.env.example` |
| HTTP、会话和控件状态 | `serve.py`、`server/store.py`、`src/api.js` |
| 模型输出格式、流解码和组件说明选择 | `server/protocol.txt`、`server/generation.py`、`server/preview.py`、`server/catalog.py` |
| 联网搜索、供应商事件和回答引用 | `server/web_search.py`、`server/generation.py`、`src/search-sources.jsx` |
| 组件类型与属性 | `server/components.json`、`server/reference.json` |
| 表达式、绑定、别名及组件树 | `src/runtime.worker.js`、`src/variants.js` |
| React 渲染与主题 | 从 `src/widgets.jsx` 进入对应的图表、媒体、行程模块；样式在 `src/` 下的 CSS 文件 |
| 普通聊天布局和交互 | `src/app.jsx`、`src/chat-shell.jsx`、`src/chat-shell.css` |
| 新回答中文字、卡片、表格与图表的入场动效 | `src/streaming.jsx`、`src/reference.css` |
| 示例、图鉴、备用文字版 | `server/examples.py`、`server/stylebook.py`、`server/reading.py` |
| 数值图表、逐系列流式绘制和分类查询 | `src/series-chart.jsx`、`src/chart-explorer.jsx`、`src/series-chart.css` |
| 可编辑清单、倒计时及多卡横滑 | `src/activities.jsx`、`src/carousel.jsx`、`serve.py` 中的活动状态校验 |

先改源码，运行 `npm ci` 和 `npm run build` 更新仓库附带的前端产物。只修改服务端时重启 Python 即可。首次运行方式见 [README](README.md)。

## 保持协议兼容

- 服务按父节点优先的顺序接收记录。保留稳定的节点 `id`、父节点引用、控件 `bind` 和默认值语义，确保已保存的旧回答仍可打开。
- 一条未写完的记录可以产生临时 `preview`。只有完整且通过校验的节点才进入存储。修改流式渲染时，应验证文字补全前后仍是同一个节点、中止后恢复已提交的内容、历史回答直接显示，以及减少动态效果时仍可操作控件。
- 扩展组件时，在对应的注册表中写清属性，接入渲染器。需要动态计算的值交由 Worker 的受限表达式求值器处理。SVG 走独立图片文档的显示路径。复用已有渲染器或别名时，仍要验证可见交互和读屏名称。
- 将新组件说明放入相应类别，由问题路由或 `lookup` 按需取用。通用提示只承担协议和基础组件。若组件需要备用文字或展示交互，在文字版和相应图鉴添加可读示例。
- 控件变化先更新浏览器，再按回答 ID 合并字段、保存到本地服务。API 凭据只由服务端读取。服务选择或配置加载有改动时，运行 `python3 -m unittest discover -s tests` 验证密钥优先级和供应商隔离。
- 发送按钮和表单沿用聊天发送入口。修改时在前端构建后运行 `node --test tests/turn-actions.test.mjs`。用“互动学习单”核对空表单、刚输入就回车、原输入框保留草稿和旧回答继续提问。
- 用“观测实验台”检验增删后筛选、计时中刷新、越界日期及手势滚动后的恢复。更新[生成式界面能力清单](docs/generative-ui-capabilities.md)时，写明官网和本地各自做了什么、看到了什么。

## 验证改动

用 `python3 serve.py --port 8766 --data-dir .data/check` 启动独立数据目录。访问 [测试实例](http://127.0.0.1:8766/) 后打开与改动相关的示例。控件改动需要实际操作、刷新、回看旧值。协议或流式改动应同时检查检查器中的节点、事件、文字版，以及中断后的状态。动到普通聊天外观时分别查看桌面与窄屏。

文档应交代哪些结论来自网页端实测、哪些是本项目的实现选择。公开示例使用独立生成的内容和仓库相对链接。提交前核对 Git 暂存文件，排除私人会话、数据库、环境配置、浏览器导出和开发机绝对路径。
