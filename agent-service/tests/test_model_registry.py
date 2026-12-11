import unittest

from app.graph import load_model_specs


class ModelRegistryTests(unittest.TestCase):
    def test_accepts_multiple_provider_adapters(self):
        specs = load_model_specs("""[
          {"id":"GPT","provider":"openai","model":"gpt","api_key_env":"OPENAI_API_KEY","role":"coordinator"},
          {"id":"DeepSeek","provider":"openai-compatible","model":"deepseek-chat","base_url":"https://api.deepseek.com/v1","api_key_env":"DEEPSEEK_API_KEY","role":"reviewer"},
          {"id":"Gemini","provider":"google","model":"gemini","api_key_env":"GOOGLE_API_KEY","role":"auditor"},
          {"id":"Claude","provider":"anthropic","model":"claude","api_key_env":"ANTHROPIC_API_KEY","role":"synthesizer"}
        ]""")
        self.assertEqual(len(specs), 4)
        self.assertEqual(specs[1].provider, "openai-compatible")
        self.assertEqual(specs[1].base_url, "https://api.deepseek.com/v1")

    def test_rejects_missing_role(self):
        with self.assertRaisesRegex(ValueError, "Missing enabled model roles"):
            load_model_specs("""[
              {"id":"GPT","provider":"openai","model":"gpt","api_key_env":"OPENAI_API_KEY","role":"coordinator"}
            ]""")

    def test_rejects_unsupported_provider(self):
        with self.assertRaisesRegex(ValueError, "Unsupported provider"):
            load_model_specs("""[
              {"id":"GPT","provider":"unknown","model":"gpt","api_key_env":"KEY","role":"coordinator"},
              {"id":"R","provider":"openai","model":"r","api_key_env":"KEY","role":"reviewer"},
              {"id":"A","provider":"openai","model":"a","api_key_env":"KEY","role":"auditor"},
              {"id":"S","provider":"openai","model":"s","api_key_env":"KEY","role":"synthesizer"}
            ]""")

    def test_requires_base_url_for_compatible_provider(self):
        with self.assertRaisesRegex(ValueError, "needs base_url"):
            load_model_specs("""[
              {"id":"GPT","provider":"openai-compatible","model":"gpt","api_key_env":"KEY","role":"coordinator"},
              {"id":"R","provider":"openai","model":"r","api_key_env":"KEY","role":"reviewer"},
              {"id":"A","provider":"openai","model":"a","api_key_env":"KEY","role":"auditor"},
              {"id":"S","provider":"openai","model":"s","api_key_env":"KEY","role":"synthesizer"}
            ]""")


if __name__ == "__main__":
    unittest.main()
