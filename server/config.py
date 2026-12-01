import os
from dataclasses import dataclass, field

OPENAI_MODEL = "gpt-6.2-sol"
FIELDS = {
    "FORMA_PROVIDER", "OPENAI_API_KEY", "OPENAI_BASE_URL",
    "DEEPSEEK_API_KEY", "DEEPSEEK_MODEL",
}


@dataclass(frozen=True)
class APIConfig:
    provider: str
    model: str
    endpoint: str
    key: str = field(repr=False)

    @property
    def name(self):
        return "DeepSeek" if self.provider == "deepseek" else "OpenAI"

    @property
    def key_variable(self):
        return self.provider.upper() + "_API_KEY"


def load_config(path):
    values = {}
    try:
        lines = path.read_text(encoding="utf-8-sig").splitlines()
    except FileNotFoundError:
        lines = []
    for number, line in enumerate(lines, 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        key, separator, value = line.partition("=")
        if not separator or not key.strip():
            raise ValueError(f".env 第 {number} 行应为 NAME=VALUE。")
        key, value = key.strip(), value.strip()
        if key not in FIELDS:
            continue
        if value.startswith(('"', "'")):
            if len(value) < 2 or value[-1] != value[0]:
                raise ValueError(f".env 第 {number} 行的引号未闭合。")
            value = value[1:-1]
        values[key] = value
    values.update({key: os.environ[key].strip() for key in FIELDS if key in os.environ})
    provider = values.get("FORMA_PROVIDER", "").lower()
    if not provider:
        deepseek_only = values.get("DEEPSEEK_API_KEY") and not values.get("OPENAI_API_KEY")
        provider = "deepseek" if deepseek_only else "openai"
    if provider == "deepseek":
        return APIConfig(
            provider, values.get("DEEPSEEK_MODEL") or "deepseek-flash",
            "https://api.deepseek.com/responses", values.get("DEEPSEEK_API_KEY", ""),
        )
    if provider == "openai":
        base = values.get("OPENAI_BASE_URL") or "https://api.openai.com/v1"
        return APIConfig(
            provider, OPENAI_MODEL, base.rstrip("/") + "/responses", values.get("OPENAI_API_KEY", ""),
        )
    raise ValueError("FORMA_PROVIDER 仅支持 openai 或 deepseek。")
