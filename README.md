# Jarvis & team

A small OpenClaw starter based on the roles in [Manan’s personal AI agent team](https://www.mananagarwal.in/ai-tinkering/). Jarvis can send a task to one of six specialists. Each has a separate workspace and a narrow brief.

This repo includes fresh example instructions and a local routing demo. Private conversations, server configuration, schedules, provider keys and connected accounts stay outside the project.

## Try it in a minute

Use Python 3.9 or newer from the repository root. The demo and generator use only the standard library.

```sh
python3 team.py route "Summarise this podcast transcript"
python3 team.py route "Which WhatsApp messages need a reply?"
python3 team.py demo
```

The first request goes to Archivist and the second to Cadbury. Open `dist/index.html` in a browser to try all seven sample tasks. To host the demo, serve that one file at any static path. It needs no backend or API keys.

The browser and the command line count distinct matching phrases from [team.json](team.json). The highest count wins. A tie or no match leaves the task with Jarvis. Try `retail podcast` to see a tie. The demo shows who would receive the task. It never calls a model, sends a message, places an order or changes an account.

## Meet the team

| Agent | ID | Assignment |
| --- | --- | --- |
| Jarvis | `main` | Handle general questions, ask for missing details and delegate clear requests |
| Cadbury | `secretary` | Triage messages and draft replies |
| Scoop | `digest` | Compile a digest from retail news |
| Postman | `substack` | Extract the argument and evidence from a newsletter |
| Maharaj | `maharaj` | Shortlist meals from a menu and preferences |
| Mr. Market | `market` | Organise watchlist notes by date and company |
| Archivist | `archivist` | Turn a supplied transcript into notes with timestamps |

## Generate an OpenClaw example

Run this on the machine where you intend to use the example. Choose a **new directory** separate from any existing OpenClaw installation.

```sh
python3 team.py generate build/starter
```

The generator creates `build/starter/openclaw.json` and one `workspaces/<id>/AGENTS.md` per agent. It refuses to overwrite directories. The configuration uses absolute workspace paths, so regenerate it when moving to a different machine.

With OpenClaw installed, validate the example in a separate state directory. Run the commands inside the parentheses to keep the environment settings local to that check.

```sh
(
  export OPENCLAW_STATE_DIR="$PWD/build/starter/state"
  export OPENCLAW_CONFIG_PATH="$PWD/build/starter/openclaw.json"
  openclaw config validate
)
```

This generated configuration passed validation with OpenClaw 2026.4.2. Validation checks the configuration schema. It does not exercise a model or confirm that a particular provider can run a handoff.

The example gives Jarvis only `agents_list`, `sessions_spawn` and `sessions_yield`. The six specialists have a wildcard tool deny rule. Their instructions ask them to work from supplied text and return a draft. No channel, model, schedule or integration is configured here.

For model-backed use, review the generated files and configure a provider and credentials separately in a dedicated OpenClaw profile. Model usage may incur charges. Keep credentials out of the repo and use fictional input for initial checks. Once a model is connected, its routing decisions follow the workspace instructions and may differ from the keyword demo.

## Adapt and test

Change the names, example requests, briefs or keyword lists in `team.json`. Keep the team lead first and use unique lowercase IDs. Rebuild the page and generate a fresh example directory after making changes.

```sh
python3 -m unittest -v
```
