# Jarvis · Personal agent team

[Run locally](#run-locally) · [Connect to OpenClaw](#connect-to-openclaw) · [More projects](https://www.mananagarwal.in/ai-tinkering/)

Turn a request and its source material into an assigned task, a reusable prompt and a record of the result. The browser workspace runs locally without an account, an OpenClaw installation or an API key.

## Run locally

Clone the repository and use Python 3.9 or newer. The builder and command line use the standard library.

```sh
git clone https://github.com/manan0308/jarvis-agent-team.git
cd jarvis-agent-team
python3 team.py build
python3 -m http.server 8090 --bind 127.0.0.1 --directory dist
```

Open [the local workspace](http://127.0.0.1:8090/). If you have a workspace backup, select **Workspace → Import workspace or team**. Stop the server with Ctrl+C. To return to your queue, rerun the last command and use the same browser profile, address and port.

The generated `dist/index.html` can also open offline. Browser storage for local files varies, so keep a backup. To self-host, publish just that file. Rebuild after editing `web/` or [team.json](team.json) so the content security policy hashes match the generated script and stylesheet.

## Your first task

1. **Write a request.** Paste your text under **Assign a task**. A request about a podcast transcript will suggest Archivist. Check the matched words, or use the agent selector to choose someone else.
2. **Select Assign task.** Open the item in the queue. Use **Copy brief** to take the instructions and request into a model you choose. You can also write notes yourself or use **Draft on device** when available.
3. **Review and save.** Add the result to **Draft or notes**, check **Mark as done** when finished and choose **Save changes**. The **Done** filter lets you reopen it. **Save text** downloads the individual brief and notes.

Assignment only adds a task to your queue. Jarvis cannot read accounts, send messages, place orders or schedule background work. Drafting runs only when you ask. The optional [browser Prompt API](https://developer.chrome.com/docs/ai/prompt-api) may download several GB on first use. If the button is absent, the task queue, manual notes, copied brief and exports still work.

## Make the team yours

| Starting agent | Handles |
| --- | --- |
| Jarvis | General tasks, ties and requests without a match |
| Cadbury | Message triage and reply drafts |
| Scoop | Retail news digests |
| Postman | Newsletter summaries |
| Maharaj | Meal ideas from a menu or preferences |
| Mr. Market | Organising market research notes |
| Archivist | Transcript and video notes |

Select an agent in **Your team** to edit its instructions, role or comma-separated keywords. **Add agent** creates another specialist. You can have one lead and up to 31 specialists. The workspace ID is permanent. Removing an agent returns their tasks to the lead.

Each matching name or keyword phrase counts once. Punctuation separates words. A single highest score wins. The Python router uses the same rule. Press **Ctrl Enter** or **⌘ Enter** in the request, agent editor or task editor to submit the current form. Escape closes a dialog and asks before discarding changes.

## Save, restore or move your work

| What you want | Where to find it | What you get |
| --- | --- | --- |
| Back up everything saved | **Workspace → Download workspace JSON** | Agents, assignments, notes and completion status |
| Restore a backup | **Workspace → Import workspace or team** | A full workspace replaces the current one after confirmation. A roster changes the agents and moves unmatched tasks to the new lead. |
| Reuse the team | **Export → Team JSON** | Agent names, instructions and keywords without any tasks |
| Run a team with OpenClaw | **Export → Download ZIP** | Configuration and per-agent workspaces without tasks or notes |

Your browser keeps saved tasks and team settings unencrypted under `jarvis.workspace.v1`. Other people using this profile and scripts on the same website may have access. Avoid secrets. Use an isolated local origin for sensitive work. Clearing site data can erase everything. If storage fills up or another tab changes the workspace, export your work before reloading. The queue holds up to 1,000 tasks. Imports must fit within 10 MB.

The app makes no requests to model servers. Moving a copied brief into another service shares that material with the service. Review imported instructions before using them with a model.

## Route a request or use a custom roster

```sh
python3 team.py route "Summarise this podcast transcript"
python3 team.py --team path/to/team.json build
python3 team.py --team path/to/team.json generate build/my-team
```

Omit `--team` to use the included roster. Run `generate` on the destination machine. It creates a fresh directory with absolute workspace paths and refuses to overwrite an existing folder.

## Connect to OpenClaw

Open **Export**, enter a new directory on your Mac or Linux machine, and download the ZIP. Extract the contents into that exact directory. Keep it separate from existing installations.

- `openclaw.json` targets the `agents.list` schema for OpenClaw 2026.4.2.
- `workspaces/<id>/AGENTS.md` contains each agent’s instructions.
- `team.json` is the portable roster.
- `README.txt` explains validation.

The generated profile allows the lead to list agents, delegate and wait for a result. Specialists have a wildcard tool deny rule. Model-based routing may choose differently from the browser’s keyword matcher.

From inside the new folder, check the installed OpenClaw version’s compatibility.

```sh
OPENCLAW_STATE_DIR="$PWD/state" OPENCLAW_CONFIG_PATH="$PWD/openclaw.json" openclaw config validate
```

This checks the schema. Configure a provider separately in a dedicated profile and test handoffs before relying on them. Provider costs may apply.

## Verify the build

```sh
python3 -m unittest -v
# Optional browser checks in a virtual environment
python3 -m venv .venv
. .venv/bin/activate
python -m pip install playwright
python -m playwright install chromium
python browser_check.py
```

The browser checks use isolated storage and exercise phone, tablet and desktop layouts, offline assignment, roster changes, backups and downloads. They compare exported ZIP contents against the Python generator without starting a model. You can pass a deployment URL you control to `browser_check.py`.
