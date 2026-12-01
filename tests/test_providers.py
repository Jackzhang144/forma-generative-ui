import io
import json
import os
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

from server import generation
from server.config import OPENAI_MODEL, load_config


class ProviderTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / ".env"
        environment = patch.dict(os.environ, {}, clear=True)
        environment.start()
        self.addCleanup(environment.stop)

    def test_default_and_environment_precedence(self):
        api = load_config(self.path)
        self.assertEqual((api.provider, api.model, api.key), ("openai", OPENAI_MODEL, ""))
        self.path.write_text("DEEPSEEK_API_KEY='from-file'\n", encoding="utf-8")
        self.assertEqual(load_config(self.path).model, "deepseek-flash")
        os.environ.update(OPENAI_API_KEY="openai-test", DEEPSEEK_API_KEY="from-environment")
        self.assertEqual(load_config(self.path).provider, "openai")
        os.environ["FORMA_PROVIDER"] = "deepseek"
        api = load_config(self.path)
        self.assertEqual(api.key, "from-environment")
        self.assertNotIn(api.key, repr(api))

    def test_each_provider_uses_its_own_endpoint_key_and_model(self):
        self.path.write_text(
            "OPENAI_API_KEY=openai-test\nDEEPSEEK_API_KEY=deepseek-test\n"
            "OPENAI_BASE_URL=https://example.org/v1/\nDEEPSEEK_MODEL=deepseek-v4-pro\n",
            encoding="utf-8",
        )
        cases = [
            ("openai", "https://example.org/v1/responses", OPENAI_MODEL, "medium"),
            ("deepseek", "https://api.deepseek.com/responses", "deepseek-v4-pro", "high"),
        ]
        for provider, endpoint, model, effort in cases:
            with self.subTest(provider=provider), patch("urllib.request.urlopen") as send:
                os.environ["FORMA_PROVIDER"] = provider
                generation.upstream(load_config(self.path), "protocol", [], "medium")
                request = send.call_args.args[0]
                self.assertEqual(request.full_url, endpoint)
                self.assertEqual(request.get_header("Authorization"), "Bearer " + provider + "-test")
                body = json.loads(request.data)
                self.assertEqual((body["model"], body["reasoning"]["effort"]), (model, effort))
                self.assertTrue(body["stream"])

    def test_explicit_provider_never_borrows_another_key(self):
        os.environ.update(FORMA_PROVIDER="deepseek", OPENAI_API_KEY="openai-test")
        with patch("urllib.request.urlopen") as send, self.assertRaisesRegex(RuntimeError, "DEEPSEEK_API_KEY"):
            generation.upstream(load_config(self.path), "protocol", [], "low")
        send.assert_not_called()

    def test_responses_events_split_across_deltas(self):
        os.environ["DEEPSEEK_API_KEY"] = "deepseek-test"
        stream = io.BytesIO(
            b'event: response.output_text.delta\ndata: {"delta":"{\\"type\\":\\"intro\\","}\n\n'
            b'data: {"type":"response.output_text.delta","delta":"\\"text\\":\\"hi\\"}"}\n\n'
            b'event: response.completed\ndata: {"response":{"usage":{"input_tokens":17}}}\n\n'
        )
        with patch("urllib.request.urlopen", return_value=stream), patch.object(
            generation, "context_for", return_value=([{"role": "user", "content": "Hi"}], [])
        ):
            records = list(generation.model_records("chat", "reply", threading.Event(), load_config(self.path)))
        self.assertEqual(records, [("item", {"type": "intro", "text": "hi"}), ("usage", 17), ("complete", None)])
