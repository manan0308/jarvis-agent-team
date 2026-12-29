import copy
import json
import re
import tempfile
import unittest
from pathlib import Path

import team


class RoutingTest(unittest.TestCase):
    def test_all_specialists(self):
        for agent in team.TEAM:
            with self.subTest(agent=agent["id"]):
                self.assertEqual(team.route(agent["name"])["agent"], agent["id"])
                for term in agent["terms"]:
                    self.assertEqual(team.route(term)["agent"], agent["id"])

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

    def test_custom_phrases_and_names(self):
        agents = copy.deepcopy(team.TEAM)
        agents[1]["terms"] = ["São Paulo", "São-Paulo"]
        self.assertEqual(team.route("São Paulo", agents)["agent"], agents[1]["id"])
        self.assertEqual(team.route("São Paulo retail", agents)["agent"], "main")
        agents[1]["terms"] = ["काम"]
        self.assertEqual(team.route("काम", agents)["agent"], agents[1]["id"])
        self.assertEqual(team.route("कम", agents)["agent"], "main")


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

    def test_export_uses_custom_lead(self):
        roster = copy.deepcopy(team.TEAM)
        roster[0]["name"] = "Dot"
        config = team.generate(self.root / "custom", roster)
        prompt = (config.parent / "workspaces/maharaj/AGENTS.md").read_text(encoding="utf-8")
        self.assertIn("Return a draft to Dot", prompt)

    def test_bad_ids_are_rejected(self):
        dest = self.root / "team.json"
        roster = copy.deepcopy(team.TEAM)
        for unsafe in ("../unsafe", "main", "a.b", "/root", "one\ntwo", None):
            roster[1]["id"] = unsafe
            dest.write_text(json.dumps(roster))
            with self.assertRaises(ValueError):
                team.read_team(dest)

    def test_page_restricts_scripts_and_connections(self):
        roster = copy.deepcopy(team.TEAM)
        roster[1]["brief"] = "</script><script>alert(1)</script>"
        target = team.build(self.root, roster)
        html = target.read_text(encoding="utf-8")
        self.assertIn("connect-src 'none'", html)
        self.assertIn('data-cfasync="false"', html)
        scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, re.S)
        self.assertEqual(len(scripts), 1)
        self.assertIn("script-src 'sha256-" + team.digest(scripts[0]) + "'", html)
        self.assertIn("style-src 'sha256-" + team.digest(re.search(r"<style>(.*?)</style>", html, re.S)[1]) + "'", html)
        self.assertNotIn("<script src=", html)
        self.assertNotIn("fetch(", html)
        self.assertEqual(list(self.root.iterdir()), [target])


if __name__ == "__main__":
    unittest.main()
