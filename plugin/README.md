# Mapacta

**English** · [Español](README.es.md)

**Mapacta helps you and your AI remember how your code works and why you built it that way.** It’s a free plugin for Claude and ChatGPT. While your AI writes the code, it leaves short notes in it. Mapacta turns those notes into a map you open in your browser and a summary for your next chat.

The notes keep **what you decided** separate from **what your AI assumed**. If you later ask for something that conflicts with a decision, Mapacta prompts the AI to remind you of your reason and ask before changing it. It can still work on the rest of your request. For example:

> **You:** Send at most one notification a day, so the app doesn’t get annoying.
>
> *Weeks later*
>
> **You:** Notify people every time something changes.
>
> **Your AI:** You chose one notification a day so the app wouldn’t get annoying. Do you want to change that?

![The map of a weather app. The daily notification limit is selected, with the decision, the reason, what is left to confirm and what a change may affect.](https://raw.githubusercontent.com/Tamecdose/mapacta/main/imagenes/mapa.en.png)

**This isn’t a task board.** Each box is a part of the code, and each column is an area of the project. Nothing moves. Select a box to see what it does, what you decided about it and what else a change might affect.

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

**ChatGPT on the web**

1. Download [mapacta-chatgpt.zip](https://github.com/Tamecdose/mapacta/raw/main/descargas/mapacta-chatgpt.zip) and leave it zipped.
2. Open [chatgpt.com/plugins](https://chatgpt.com/plugins), select **Add ZIP file** and choose it. Some accounts don’t have this option.
3. In each new chat, type `@` and select **Mapacta**. Then attach your project as a ZIP or describe what you want to build.

ChatGPT won’t update Mapacta by itself. When there’s a new version, download and add the ZIP again.

## Open your first map

**Starting from scratch?** Describe what you want to build and why any constraints matter. Your AI records those reasons as it writes the code.

**Already have a project?** Open it in Claude Code or attach the ZIP to your chat. You can start with this request.

> Show me a map of this project. What decisions have we recorded, and what still needs my input?

Open `MAPACTA.html` in your browser and search in your own words. The map is available in **English and Spanish**. If your project already has notes in either language, Mapacta keeps using it.

| In the map | What you can do |
|---|---|
| **What you decided** | Review a decision and the reason you gave. |
| **To confirm** | Check what your AI assumed and tell it which parts you agree with. |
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

On an existing project without Mapacta notes, your AI asks before adding anything unless you ask for the map yourself.

| File or note | Purpose |
|---|---|
| `MAPACTA.html` | The interactive map you open in a browser. |
| `MAPACTA.md` | A summary for the next assistant. |
| `.mapacta/indice.json` | An index that lets Mapacta detect changes since the last update. |
| `@atlas` comments in code and the README | Descriptions, decisions (`@atlas!`) and assumptions (`@atlas?`). Your AI creates a README if needed. |
| `AGENTS.md` and `CLAUDE.md` | Your AI adds a line to each existing file pointing to `MAPACTA.md`. If neither exists, it creates `AGENTS.md`. |

Reading the summary and writing notes uses part of your usage allowance.

</details>

<details>
<summary><strong>Privacy</strong></summary>

The map generator runs wherever your AI works. It makes no network requests and writes only inside your project. Files you share with Claude or ChatGPT are still subject to the data settings of that account.

The source scan skips hidden files such as `.env`, but it can read files listed in `.gitignore`.

</details>

<details>
<summary><strong>Troubleshooting and removal</strong></summary>

| Problem | What to try |
|---|---|
| Empty map | Ask your AI to mark the main parts of the project and rebuild the map. |
| Missing connections or warnings | Ask your AI to check the relevant code and review Mapacta’s warnings. |
| `node: command not found` or an older Node.js version | Install Node.js 22 or later and restart Claude Code. Until then, Claude can still write notes. |
| ChatGPT describes the map but gives you no files | Ask whether it could run the included generator and write files. It needs Node.js 22 or later in its own environment, so installing it on your computer won’t help. |
| An existing `MAPACTA.md` or `MAPACTA.html` blocks generation | If you created that file, rename it and ask for the map again. |

To remove the project files and notes, ask your AI to “Remove Mapacta from this project.” Save any decisions you want to keep before confirming. Uninstalling the plugin, from the page where you added it or with `/plugin` in Claude Code, leaves existing project files in place.

</details>

[Developer guide in Spanish](https://github.com/Tamecdose/mapacta/blob/main/DESARROLLO.md) · [Apache 2.0 license](LICENSE)

© 2026 Mapacta contributors. Includes TypeScript by Microsoft, also licensed under Apache 2.0.
