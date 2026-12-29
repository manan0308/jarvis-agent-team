# Jarvis · Personal agent team

[Open the workspace](https://www.mananagarwal.in/ai-tinkering/jarvis/) to manage your own team. Set agent instructions, route requests to an owner, keep drafts and download a working OpenClaw configuration.

## Work in the browser

1. **Set up your team.** Start with Jarvis and six specialists or edit their names, instructions and routing keywords. Choose **Add agent** to create a specialist. You can keep up to 31 specialists and one lead.
2. **Assign a task.** Enter a request and any material it needs. Check the suggested agent and the phrases that matched. You can override the suggestion before assignment or change the owner later.
3. **Do the work.** Open the task. Use **Copy brief** to take its instructions and request into a model of your choice, or write your own notes. Where the browser supports it, **Draft on device** runs the assigned agent’s instructions locally. Review and save the result.
4. **Keep a record.** Save a task as text or mark it done. Open **Workspace** to download everything as JSON, restore an earlier file or clear the workspace.

Assignment adds a task to the queue. A model runs only when you ask it to draft. Browser drafting requires the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) and a compatible device. Your browser may need to download a model on first use. If unavailable, routing, notes, the brief and all exports still work.

The router counts each matching phrase or agent name once. A unique highest score wins. Ties and requests with no matches go to the lead. Punctuation separates words. The same rules run in the Python command line.

### Storage and privacy

The app saves a workspace in browser storage under **jarvis.workspace.v1**. This data is unencrypted and accessible to scripts on the same origin. Use a separate local installation for stronger isolation. Keep secrets out of tasks and agent instructions. Browser storage can be cleared or fill up. Export a backup when a warning appears.

No backend, analytics, external scripts, API keys, message sending, account integrations or scheduled activities are part of the web app. The page continues to work offline after loading. Open the built HTML directly to keep an offline copy.

## Export to OpenClaw

Choose **Export OpenClaw**, enter a new directory on your Mac or Linux machine and download the ZIP. Extract its contents into that exact directory. It includes the following files.

- **openclaw.json** uses the agents.list schema for OpenClaw 2026.4.2.
- **workspaces/&lt;id&gt;/AGENTS.md** gives each agent a separate role and set of instructions.
- **team.json** preserves the names, instructions and keywords for another browser or the CLI.
- **README.txt** explains how to validate the installation.

The **Team JSON** option downloads the roster alone. Neither team export includes tasks or notes. A workspace backup includes both. Import files only from a trusted source and review instructions before enabling any model.

The lead can list agents, delegate to a named specialist and wait for a response. Specialists receive a wildcard tool deny rule. The OpenClaw profile uses role instructions for model-based routing, so decisions may differ from the exact keyword matcher.

Check the configuration in isolation from inside the new folder.

~~~sh
OPENCLAW_STATE_DIR="$PWD/state" OPENCLAW_CONFIG_PATH="$PWD/openclaw.json" openclaw config validate
~~~

Confirm schema compatibility with your installed release. Configure the provider separately in a dedicated OpenClaw profile. Provider costs may apply. Validation checks the schema only. Test model handoffs independently.

## Run or publish your own version

The builder and CLI use Python 3.9+ and the standard library. From this repository, run the following commands.

~~~sh
python3 team.py build
python3 -m http.server 8090 --bind 127.0.0.1 --directory dist
~~~

Open [localhost:8090](http://127.0.0.1:8090/) or open the generated HTML directly. To publish, serve just **dist/index.html** at any static path. Keep the inline script and stylesheet intact. Their hashes are pinned in the generated content security policy. Run the build again after editing the source. No model, provider or server setup is needed to manage the team.

The repository's team.json controls the initial roster. To use a downloaded team file instead, pass its path before the subcommand.

~~~sh
python3 team.py --team path/to/team.json build
python3 team.py --team path/to/team.json route "Summarise this podcast transcript"
python3 team.py --team path/to/team.json generate build/my-team
~~~

The generator creates a new directory with absolute workspace paths and refuses to overwrite anything. Run it on the destination machine. The CLI also accepts these subcommands without the team option.

## Verify

~~~sh
python3 -m unittest -v
~~~

The optional browser suite requires Playwright and Chromium. It runs against a local build by default. When passing a URL, use a deployment you control.

~~~sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 browser_check.py
~~~

The suite tests desktop and phone layouts, offline assignment, completion, roster editing, restoring a backup, invalid imports and text downloads. It verifies every workspace file and the OpenClaw configuration in a browser-generated ZIP against the Python generator. It does not trigger model downloads.
