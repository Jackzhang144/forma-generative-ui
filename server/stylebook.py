def stylebook(node):
    nodes = []

    def add(ident, component, parent="root", **props):
        nodes.append(node(ident, component, parent, **props))

    add(
        "styles",
        "card",
        title="官网样式图鉴",
        subtitle="布局、控件、图形与交互状态",
        icon="layers",
        tone="teal",
        variant="outline",
    )
    add("pages", "tabs", "styles", bind="stylePage")
    for key, name in [
        ("editorial", "排版"),
        ("appearance", "外观"),
        ("forms", "控件"),
        ("charts", "图表"),
        ("motion", "动效"),
        ("media", "媒体"),
        ("travel", "行程"),
    ]:
        add(key, "tab", "pages", label=name)

    add("spread", "bento", "editorial", columns=2, gap=12)
    add("lead", "grid-item", "spread", span=2)
    add("cover", "box", "lead", background="soft", padding=16, radius=12, border=True)
    add("column", "col", "cover", gap=6)
    add(
        "editor_title",
        "title",
        "column",
        text="用一页讲清光与颜色",
        size="xl",
        weight="semibold",
    )
    add("desc", "text", "column", text="光的三原色可以叠加。", size="md")
    add("emphasis", "bold", "desc", text="红光与绿光相加得到黄光。")
    add("editorcap", "caption", "column", text="光学笔记 · 加色混合", color="muted")
    add("stylesflow", "flow", "cover", gap=8)
    for ident, kind, txt in [
        ("it", "italic", "斜体"),
        ("un", "underline", "下划线"),
        ("st", "strikethrough", "删除线"),
        ("lab", "label", "标签"),
    ]:
        add("fi" + ident, "flow-item", "stylesflow")
        add(ident, kind, "fi" + ident, text=txt)
    add(
        "quote",
        "blockquote",
        "spread",
        text="观察同一束光在不同介质里的变化。",
        by="实验提问",
    )
    add(
        "excerpt",
        "excerpt",
        "spread",
        title="观察记录",
        text="入射角改变时，折射方向随之改变。",
    )
    add("overlap", "stack", "editorial")
    add("under", "box", "overlap", background="soft", padding=14)
    add(
        "legend",
        "text-only-markdown",
        "under",
        text="**照度**用 lx 表示，亮度的变化可以对照下表。",
    )
    add("overlay", "stack-item", "overlap", placement="top-right")
    add(
        "tag",
        "badge",
        "overlay",
        text="示例",
        variant="outline",
        pill=True,
        tone="teal",
    )
    add("checklist", "list", "editorial", ordered=True)
    add(
        "item",
        "list-item",
        "checklist",
        label="改变一个参数",
        description="其余条件保持一致。",
    )
    add("exptable", "table", "editorial", dividers="all", stickyHeader=True)
    for group, header, rows in [
        ("th", True, [["光源", "示例照度"]]),
        ("tb", False, [["低亮度", "120 lx"], ["高亮度", "360 lx"]]),
    ]:
        add(group, "table-section", "exptable", header=header)
        for i, row in enumerate(rows):
            rid = group + str(i)
            add(rid, "table-row", group, header=header)
            for j, text in enumerate(row):
                add(
                    rid + str(j),
                    "table-cell",
                    rid,
                    text=text,
                    header=header,
                    align="left" if not j else "right",
                )
    add("div", "divider", "editorial")
    add("typography", "markdown", "editorial", text="强度按 $1/r^2$ 变化。")
    add("equ", "math", "editorial", latex=r"I(r)=\frac{P}{4\pi r^2}")
    add(
        "formula_code",
        "code",
        "editorial",
        language="text",
        code="intensity = power / (4 × π × radius²)",
    )
    add(
        "color_references",
        "link",
        "editorial",
        text="CIE 国际照明委员会",
        href="https://cie.co.at/",
    )

    add("style_controls", "grid", "appearance", columns=2, gap="sm")
    for ident, title, choices, default in [
        (
            "variant",
            "按钮外观",
            [("填充", "solid"), ("描边", "outline"), ("轻量", "ghost")],
            "solid",
        ),
        ("theme", "卡片主题", [("浅色", "light"), ("深色", "dark")], "light"),
        (
            "tone",
            "强调色",
            [
                ("青绿", "teal"),
                ("紫色", "violet"),
                ("蓝色", "blue"),
                ("琥珀", "amber"),
                ("玫红", "rose"),
            ],
            "teal",
        ),
        ("size", "字号", [("小", "sm"), ("中", "md"), ("大", "lg")], "md"),
        (
            "tableLines",
            "表格分隔",
            [("横线", "rows"), ("网格", "all"), ("无", "none")],
            "rows",
        ),
        (
            "cardVariant",
            "容器外观",
            [("边框", "outline"), ("浅色底", "soft"), ("纯内容", "plain")],
            "outline",
        ),
    ]:
        add(
            "pick_" + ident,
            "select",
            "style_controls",
            label=title,
            bind=ident,
            default=default,
            options=[{"label": a, "value": b} for a, b in choices],
        )
    add(
        "pill_control",
        "toggle",
        "style_controls",
        label="胶囊圆角",
        bind="pill",
        default=True,
    )
    add(
        "radius_control",
        "slider",
        "style_controls",
        label="卡片圆角",
        bind="rounding",
        min=0,
        max=32,
        step=1,
        default=14,
        unit="px",
    )
    add(
        "type_demo",
        "card",
        "appearance",
        title="混光实验",
        subtitle="实时预览",
        icon="palette",
        tone="{{tone}}",
        theme="{{theme}}",
        variant="{{cardVariant}}",
        radius="{{rounding}}",
    )
    add("paint", "row", "type_demo", gap="sm")
    add(
        "paintbadge",
        "badge",
        "paint",
        text="观察记录",
        tone="{{tone}}",
        variant="{{variant}}",
        pill="{{pill}}",
        size="{{size}}",
    )
    add(
        "paintbutton",
        "button",
        "paint",
        label="记下一次观察",
        action="set",
        bind="noted",
        value=True,
        default=False,
        variant="{{variant}}",
        pill="{{pill}}",
        size="{{size}}",
    )
    add(
        "result_text",
        "text",
        "type_demo",
        text="{{noted ? '已记录这次观察。' : '可以调整上面的选项，比较同一组内容在不同外观下的表现。'}}",
        size="{{size}}",
    )
    add(
        "style_table",
        "table",
        "type_demo",
        dividers="{{tableLines}}",
        columns=["条件", "观察"],
        rows=[["红光 + 绿光", "黄光"], ["蓝光 + 绿光", "青光"]],
    )

    add("form", "form", "forms", label="保存设置", bind="saved")
    add(
        "tags",
        "chip-input",
        "form",
        label="实验标签",
        default=["光学", "观察"],
        bind="tags",
    )
    add("fields", "grid", "form", columns=2)
    add(
        "in", "input", "fields", label="实验名称", default="混光实验", bind="experiment"
    )
    add(
        "da",
        "date-picker",
        "fields",
        label="记录日期",
        bind="recordDate",
        default="2026-12-01",
    )
    add(
        "sl",
        "slider",
        "form",
        label="亮度",
        bind="brightness",
        default=60,
        min=0,
        max=100,
        step=1,
        marks=[0, 50, 100],
    )
    add("chs", "checkbox", "form", label="显示刻度", bind="ticks", default=True)
    add("clock", "countdown", "forms", label="观察倒计时", seconds=12)
    add("rg", "radio-group", "form", label="观察条件", bind="ambient", default="室内")
    add("r1", "radio", "rg", label="室内", value="室内")
    add("r2", "radio", "rg", label="室外", value="室外")
    add(
        "sc",
        "segmented-control",
        "form",
        label="光源",
        bind="light",
        options=["点光源", "面光源"],
        default="点光源",
    )
    add(
        "sel",
        "select",
        "form",
        label="显示单位",
        searchable=True,
        clearable=True,
        bind="unit",
        default="lx",
        options=["lx", "klx"],
    )
    add(
        "tx", "textarea", "form", label="备注", bind="notes", placeholder="记录观察结果"
    )
    add("actionrow", "row", "forms", gap=8)
    add(
        "menu",
        "native-menu",
        "actionrow",
        label="显示密度",
        bind="density",
        options=["适中", "紧凑"],
    )
    add(
        "tip",
        "tooltip",
        "actionrow",
        label="关于刻度",
        content="刻度会标出最小值、中点和最大值。",
    )
    add("press", "pressable", "actionrow", label="标为重点", bind="important")
    add("pop", "popover", "forms")
    add("ptr", "popover-trigger", "pop", label="什么是照度？")
    add("pco", "popover-content", "pop", text="照度表示单位面积接收到的光通量。")
    for ident, kind, txt in [
        ("mod", "host-modal", "打开实验说明"),
        ("sheet", "full-height-popover", "打开阅读面板"),
    ]:
        add(
            ident,
            kind,
            "forms",
            label=txt,
            title="实验说明",
            text="固定光源，改变距离，记录同一平面的照度。",
        )
    add("btnrow", "row", "forms")
    for i, (name, variant) in enumerate(
        [("主要操作", "solid"), ("次要操作", "outline"), ("轻量操作", "ghost")]
    ):
        add(
            "bt" + str(i),
            "button",
            "btnrow",
            label=name,
            variant=variant,
            action="set",
            bind="chosenAction",
            value=name,
            pill=i == 1,
        )
    add("disabled", "button", "btnrow", label="暂不可用", disabled=True)
    add("result", "caption", "forms", text="{{chosenAction}}")

    add(
        "chartmode",
        "segmented-control",
        "charts",
        label="图表类型",
        bind="chartKind",
        options=[
            {"label": a, "value": b}
            for a, b in [("折线", "line"), ("面积", "area"), ("柱状", "bar")]
        ],
        default="line",
    )
    add("surface", "plot-surface", "charts", title="一周的光照测量")
    data = [
        {"label": "窗边", "values": [2, 4, 3, 7, 6, 8], "color": "teal"},
        {"label": "桌面", "values": [1, 3, 2, 4, 3, 5], "color": "amber"},
    ]
    add(
        "chart",
        "chart",
        "surface",
        kind="{{chartKind}}",
        title="测量序列",
        labels=["一", "二", "三", "四", "五", "六"],
        showDots=True,
        unit=" klx",
    )
    for index, series in enumerate(data):
        add(f"light-series-{index}", "chart-series", "chart", **series)
    add("note", "plot-overlay", "surface", x=68, y=15, label="午后采样")
    add("pttip", "plot-tooltip", "surface", x=22, y=70, text="相同条件下的两组样本")
    add("cg", "grid", "charts", columns=2)
    slices = [
        {"label": "散射光", "value": 62, "color": "teal"},
        {"label": "直射光", "value": 38, "color": "amber"},
    ]
    add("pie", "pie-chart", "cg", title="光源占比", items=slices, hole=0)
    add("segbar", "segmented-bar-chart", "cg", title="相对比例", items=slices, unit="%")
    add(
        "drawing",
        "svg",
        "charts",
        width=400,
        height=58,
        label="入射光方向",
        elements=[
            {
                "shape": "line",
                "x1": 20,
                "y1": 48,
                "x2": 180,
                "y2": 12,
                "stroke": "teal",
                "strokeWidth": 3,
            },
            {
                "shape": "line",
                "x1": 180,
                "y1": 12,
                "x2": 360,
                "y2": 48,
                "stroke": "amber",
                "strokeWidth": 3,
            },
        ],
    )
    add(
        "audio",
        "recording-waveform",
        "charts",
        label="样本振幅 · 可拖动定位",
        duration=12,
        bind="samplePosition",
    )
    add("sp", "spacer", "charts", size=4)

    add("group", "animate-group", "motion", enter="slide")
    for i, (kind, txt) in enumerate(
        [
            ("pulse-indicator", "正在采样"),
            ("loading-indicator", "等待样本"),
            ("shimmer-text", "解析光谱…"),
        ]
    ):
        add("ai" + str(i), "animate-item", "group")
        add("anim" + str(i), kind, "ai" + str(i), label=txt, text=txt)
    add("anim", "animate", "motion", enter="scale")
    add("skel", "loading-block", "anim", label="结果骨架", lines=3)
    add("transition", "transition", "motion", trigger="{{deckIndex}}", enter="fade")
    add("load", "loading", "transition", label="处理样本")
    add("lot", "lottie", "motion", label="轨道动效")
    add(
        "reveal",
        "reveal",
        "motion",
        label="查看观察建议",
        text="拖动卡片或用方向键翻页。",
    )
    add(
        "swipe",
        "swipe-stack",
        "motion",
        label="光学卡片堆",
        bind="deckIndex",
        default=0,
    )
    for i, (a, b) in enumerate(
        [("反射", "光返回原来的介质。"), ("折射", "光传播的方向在界面处改变。")]
    ):
        add("d" + str(i), "carousel-item", "swipe", label=a)
        add("dt" + str(i), "text", "d" + str(i), text=a + " · " + b)
    add(
        "flip",
        "flashcard-flip",
        "motion",
        front="照度的单位是什么？",
        back="勒克斯（lx）。",
        bind="flipped",
    )
    add("confetti", "celebration", "motion", label="完成实验")

    add("mediarow", "row", "media")
    add("favicon", "favicon", "mediarow", label="光学笔记")
    add("icon", "icon", "mediarow", name="book", label="阅读材料")
    add("course", "learning-course-icon", "mediarow", emoji="◉", label="光学基础")
    add(
        "cite",
        "citation-pill",
        "mediarow",
        label="1 个来源",
        title="术语来源",
        text="国际照明委员会发布照明术语。",
        href="https://cie.co.at/",
    )
    add("cg2", "grid", "media", columns=2)
    add(
        "snapshot",
        "page-snapshot-prose",
        "cg2",
        title="阅读摘录",
        text="白光可以由不同波长的光组合而成。",
    )
    add(
        "html",
        "html-view",
        "cg2",
        title="实验手记",
        html="<p>先<strong>对齐光源</strong>，再读取示数。</p>",
    )
    add(
        "readhtml",
        "read-only-html-view",
        "media",
        title="只读摘要",
        html="<p>两组测量的单位都是 <mark>klx</mark>。</p>",
    )
    add("picrow", "carousel", "media", bind="mediaIndex")
    add("original", "carousel-item", "picrow", label="配色原图")
    add("img", "image", "original", src="/media/palette.svg", alt="分层的色彩样本")
    add(
        "mediaitem",
        "carousel-media-item",
        "picrow",
        label="图像卡片",
        src="/media/palette.svg",
        alt="色彩样本图",
    )
    add(
        "searchimg",
        "search-image",
        "media",
        src="/media/palette.svg",
        alt="色彩参考图",
        source="本地图鉴素材",
    )
    add(
        "editimg",
        "page-editable-image",
        "media",
        src="/media/palette.svg",
        alt="青、紫、黄三种色彩的对照",
        bind="imageAlt",
    )
    add("video", "youtube", "media", title="Big Buck Bunny", videoId="aqz-KE-bpKQ")
    add(
        "map",
        "legacy-map-thumbnail",
        "media",
        title="两个采样点",
        places=[
            {"label": "窗边", "x": 33, "y": 40},
            {"label": "庭院", "x": 68, "y": 62},
        ],
        bind="place",
    )
    add(
        "clock",
        "learning-course-reminder-time-picker",
        "media",
        label="本地学习时间",
        bind="studyTime",
        default="09:30",
    )
    add(
        "goal",
        "automation-goal-card",
        "media",
        title="比较两组数据",
        text="完成后勾选，状态保存在本机。",
        bind="goal",
    )

    add("stage", "flight-stage", "travel", title="上海至东京 · 示例行程")
    add("search", "flight-search-controls", "stage")
    add("routes", "grid", "search", columns=2)
    add(
        "origin",
        "flight-airport-autocomplete",
        "routes",
        label="出发机场",
        bind="fromCode",
        default="SHA",
    )
    add(
        "destination",
        "flight-airport-picker",
        "routes",
        label="到达机场",
        bind="toCode",
        default="HND",
    )
    add("tripactions", "row", "search")
    add(
        "swap",
        "flight-leg-toggle-icon",
        "tripactions",
        fromBind="fromCode",
        toBind="toCode",
    )
    add(
        "dates",
        "flight-calendar-modal",
        "tripactions",
        label="选择日期",
        departBind="departDate",
        returnBind="returnDate",
    )
    add(
        "passengers",
        "flight-passenger-popover",
        "tripactions",
        label="乘客",
        bind="passengers",
        default=1,
    )
    add(
        "prefer",
        "flight-search-preference",
        "tripactions",
        label="舱位",
        bind="cabin",
        options=["经济舱", "商务舱"],
    )
    add("alternative", "details", "search", title="备选机场")
    add(
        "nativepicker",
        "flight-native-airport-picker",
        "alternative",
        label="备选目的地",
        bind="altAirport",
        default="NRT",
    )
    add("tripfacts", "row", "search")
    add("airname", "flight-airport-name", "tripfacts", code="{{fromCode}}")
    add(
        "datelabel",
        "flight-native-date-label",
        "tripfacts",
        label="出发",
        date="{{departDate}}",
    )
    add(
        "submit",
        "flight-search-submit",
        "search",
        label="查看本地示例行程",
        bind="searchRun",
    )
    add(
        "empty",
        "caption",
        "stage",
        text="{{(fromCode=='SHA' && toCode=='HND') ? '航班与价格为演示数据。' : '本地示例仅包含 SHA 到 HND 的行程。'}}",
    )
    add("anchor", "flight-results-anchor", "stage", title="可选航程")
    add("filters", "flight-result-filters", "anchor")
    add(
        "filter",
        "flight-results-filter-control",
        "filters",
        label="经停次数",
        bind="stops",
        options=["全部", "仅直飞"],
        default="全部",
    )
    add("layout", "flight-selection-layout", "anchor")
    add("scroll", "flight-results-scroll", "layout")
    add("moving", "flight-native-row-transition", "scroll", trigger="{{searchRun}}")
    for i, fields in enumerate(
        [
            ("08:20", "12:00", "2 h 40 m", "¥1,640", "直飞"),
            ("10:10", "16:55", "5 h 45 m", "¥1,280", "一次经停"),
        ]
    ):
        ident = "trip" + str(i)
        dep, arr, duration, price, stops = fields
        condition = "fromCode=='SHA' && toCode=='HND'" + (
            " && stops!='仅直飞'" if i else ""
        )
        add(
            ident,
            "flight-selection-region",
            "moving",
            bind="itinerary",
            value=ident,
            visible="{{" + condition + "}}",
        )
        add(
            ident + "row",
            "flight-row-header",
            ident,
            airline="示例航班 " + str(i + 1),
            depart=dep,
            arrive=arr,
            duration=duration,
            price=price,
            stops=stops,
            **{"from": "SHA", "to": "HND"},
        )
        add(
            ident + "facts",
            "flight-selection-metadata",
            ident,
            items=["{{cabin}}", "{{passengers}} 位乘客"],
        )
        add(
            ident + "detail",
            "flight-row-details",
            ident,
            label="航程详情",
            text="时间均为当地时间。此行程来自本地样例。",
        )
        add(
            ident + "select",
            "flight-booking-continue",
            ident,
            label="选择这班",
            bind="itinerary",
            value=ident,
        )
    return nodes
