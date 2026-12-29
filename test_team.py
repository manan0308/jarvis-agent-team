import json
import tempfile
import unittest
from pathlib import Path

import team


class RoutingTest(unittest.TestCase):
    def test_all_samples_and_roles(self):
        for agent in team.TEAM:
            with self.subTest(agent=agent["id"]):
                self.assertEqual(team.route(agent["example"])["agent"], agent["id"])
                self.assertEqual(team.route(agent["name"])["agent"], agent["id"])

    def test_unknown_and_tied_tasks_stay_with_jarvis(self):
        for request in ["", "restock", "Help me organise the weekend", "retail podcast"]:
            self.assertEqual(team.route(request)["agent"], "main")

    def test_word_boundaries_case_and_multiword_phrases(self):
        self.assertEqual(team.route("Review this MAILING-LIST.")["agent"], "substack")
        self.assertEqual(team.route("Watch the stockyard")["agent"], "main")
        self.assertEqual(team.route("WhatsApp reply about retail")["agent"], "secretary")

    def test_repetition_cannot_break_a_tie(self):
        result = team.route("podcast podcast podcast retail")
        self.assertEqual(result["agent"], "main")
        self.assertEqual(result["matches"], {"archivist": ["podcast"], "digest": ["retail"]})


class BuildTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()

    def test_isolated_config_and_instructions(self):
        config = team.generate(self.root / "starter")
        data = json.loads(config.read_text(encoding="utf-8"))
        self.assertEqual(list(data), ["agents"])
        main, *others = data["agents"]["list"]
        self.assertEqual(main["tools"], {"allow": ["agents_list", "sessions_spawn", "sessions_yield"]})
        self.assertEqual(main["subagents"]["allowAgents"], [a["id"] for a in others])
        self.assertEqual([a["id"] for a in [main, *others]], team.IDS)
        for entry in [main, *others]:
            path = Path(entry["workspace"])
            self.assertEqual(path, config.parent / "workspaces" / entry["id"])
            prompt = (path / "AGENTS.md").read_text(encoding="utf-8")
            self.assertIn(entry["name"], prompt)
            self.assertIn(team.BOUNDARIES, prompt)
            if entry != main:
                self.assertEqual(entry["tools"], {"deny": ["*"]})
                self.assertNotIn("subagents", entry)

    def test_existing_directory_is_preserved(self):
        with self.assertRaises(FileExistsError):
            team.generate(self.root)
        self.assertEqual(list(self.root.iterdir()), [])

    def test_demo_is_self_contained(self):
        target = team.build_demo(self.root)
        html = target.read_text(encoding="utf-8")
        self.assertIn("connect-src 'none'", html)
        self.assertIn(json.dumps(team.TEAM, ensure_ascii=True), html)
        for token in ["__TEAM__", "fetch(", "<script src=", "localStorage", "http://", "https://"]:
            self.assertNotIn(token, html)
        self.assertEqual(list(self.root.iterdir()), [target])


if __name__ == "__main__":
    unittest.main()
