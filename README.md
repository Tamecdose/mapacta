# Mapacta

**English** · [Español](README.es.md)

**Mapacta is a free Claude plugin that turns the notes Claude leaves in your code into a searchable map and a summary for your next chat.** Open the map in your browser to find a feature, review the decisions behind it, and see what a change might affect.

As Claude writes code, it records **what you decided** separately from **what it assumed**. If a request conflicts with a past decision, Mapacta prompts Claude to explain the original reason and ask before changing it. Claude can still work on the rest of your request. For example:

> **You:** Send at most one notification a day, so the app doesn’t get annoying.
>
> *Weeks later*
>
> **You:** Notify people every time something changes.
>
> **Claude:** You chose one notification a day so the app wouldn’t get annoying. Do you want to change that?

![The map of a reminders app. The daily notification limit is selected, with the decision, the reason, what is left to confirm and what a change may affect.](https://raw.githubusercontent.com/Tamecdose/mapacta/main/imagenes/mapa.en.png)

## Install

**Claude on the web or desktop**

1. Open [claude.ai/plugins](https://claude.ai/plugins) and select **Add** → **Add marketplace**.
2. Choose **Add from a repository** and paste `https://github.com/Tamecdose/mapacta`.
3. Add **Mapacta** from the new marketplace. In **Settings → Capabilities**, make sure Claude can run code and create files.

**Claude Code**

Install [Node.js 22 or later](https://nodejs.org/) and enter this command in Claude Code.

```text
/plugin install mapacta --marketplace Tamecdose/mapacta
```

If Claude asks to run `mapacta.cjs`, that’s the map generator included with the plugin.

## Open your first map

**Starting from scratch?** Describe what you want to build and why any constraints matter. Claude records those reasons as it writes the code.

**Already have a project?** Open it in Claude Code or upload the ZIP to Claude. You can start with this request.

> Show me a map of this project. What decisions have we recorded, and what still needs my input?

Open `MAPACTA.html` in your browser and search in your own words. The map is available in **English and Spanish**. If your project already has notes in either language, Mapacta keeps using it.

| In the map | What you can do |
|---|---|
| **What you decided** | Review a decision and the reason you gave. |
| **To confirm** | Check Claude’s assumptions and tell it which ones you agree with. |
| **What changed** | Find revised or removed decisions and code whose description may be out of date. |
| **Connections** | Follow a change across the project. Select **Copy for my AI**, paste the text into your chat, and finish the request. |

Mapacta traces connections in JavaScript and TypeScript, including scripts in HTML. It can miss links. In other languages and in `.vue`, `.svelte` and `.astro` files, it shows the notes alongside their locations.

## Before you share it

**Make sure no password slipped in.** Mapacta leaves the values in your code off the map, but in rare cases a password or key written in the code can still appear. Check the map, the summary and the code before you publish them. Anyone who can open them can also read your decisions.

## Continue in a new chat

Keep the latest ZIP, including the hidden `.mapacta/` folder. Share the project with the next assistant and ask it to check your decisions before editing.

> Read `MAPACTA.md` before editing. Tell me which decisions apply to this change.

Another assistant can read the summary without installing Mapacta. The next time you work with Mapacta, it refreshes the map from the notes in your project.

<details>
<summary><strong>What Mapacta adds to your project</strong></summary>

On an existing project without Mapacta notes, Claude asks before adding anything unless you ask for the map yourself.

| File or note | Purpose |
|---|---|
| `MAPACTA.html` | The interactive map you open in a browser. |
| `MAPACTA.md` | A summary for the next assistant. |
| `.mapacta/indice.json` | An index that lets Mapacta detect changes since the last update. |
| `@atlas` comments in code and the README | Descriptions, decisions (`@atlas!`) and assumptions (`@atlas?`). Claude creates a README if needed. |
| `AGENTS.md` and `CLAUDE.md` | Claude adds a line to each existing file pointing to `MAPACTA.md`. If neither exists, it creates `AGENTS.md`. |

Claude uses part of your usage allowance to read the summary and write notes.

</details>

<details>
<summary><strong>Privacy</strong></summary>

The map generator runs wherever Claude works. It makes no network requests and writes only inside your project. Claude’s data settings still apply to files you share with it.

The source scan skips hidden files such as `.env`, but it can read files listed in `.gitignore`.

</details>

<details>
<summary><strong>Troubleshooting and removal</strong></summary>

| Problem | What to try |
|---|---|
| Empty map | Ask Claude to mark the main parts of the project and rebuild the map. |
| Missing connections or warnings | Ask Claude to check the relevant code and review Mapacta’s warnings. |
| `node: command not found` or an older Node.js version | Install Node.js 22 or later and restart Claude Code. Until then, Claude can still write notes. |
| An existing `MAPACTA.md` or `MAPACTA.html` blocks generation | If you created that file, rename it and ask for the map again. |

To remove the project files and notes, ask Claude to “Remove Mapacta from this project.” Save any decisions you want to keep before confirming. Uninstalling the plugin through **Plugins** or `/plugin` in Claude Code leaves existing project files in place.

</details>

[Report an issue](https://github.com/Tamecdose/mapacta/issues) · [Developer guide in Spanish](https://github.com/Tamecdose/mapacta/blob/main/DESARROLLO.md) · [Apache 2.0 license](LICENSE)

Issues are public. Leave out private code and credentials.

© 2026 Mapacta contributors. Includes TypeScript by Microsoft, also licensed under Apache 2.0.
