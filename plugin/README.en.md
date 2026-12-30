# Mapacta

> **Español:** [lee esta página en español](README.md).

You ask Claude for an app and, a few days later, you no longer remember what you decided or where anything is. With Mapacta, Claude notes it down while it writes the code and draws it on a map you open in your browser. If you later ask for something that clashes with what you decided, its rule is to remind you and ask before changing it.

Once it is installed, you just talk to Claude. The map comes out in English or Spanish, depending on the language you start the project in. It is free.

## Install it

- **In Claude, on the web or in the desktop app:** open the [plugins page](https://claude.ai/plugins), choose *Add* and then *Add marketplace*, paste `https://github.com/Tamecdose/mapacta` and add Mapacta.
- **In Claude Code:** type `/plugin install mapacta --marketplace Tamecdose/mapacta`.

## Try it

Say these three things to Claude, one after the other:

1. **“Make me a page where neighbors sign up to water the community garden. At most 2 times a week each, because it is always the same people.”** You get the page and the map. Under “What you decided” you will see the limit of 2, with your reason.
2. **“Let them water 3 times a week, and put the names in alphabetical order.”** It sorts the names and, before touching the limit, reminds you why you chose 2.
3. **“What happens if I change the watering limit?”** It tells you what else may be affected, without changing anything.

Already have a project? Say: “Show me the map of this project.”

You can also ask “What did I decide about the shifts?”, or say “I confirm the part about Monday” to turn something Claude assumed into your own decision.

## What it leaves in your project

| What | What for |
|---|---|
| Comments that start with `@atlas`, in the code and at the top of the README (it creates one if there is none) | They say what each part is and what you decided. They do not change what your program does |
| `MAPACTA.html` | The map, for you |
| `MAPACTA.md` | The same as text, for the next AI |
| The `.mapacta` folder | Its memory: that is how it knows what changed since last time |
| One line in `AGENTS.md` and in `CLAUDE.md`, whichever exist | It tells the next AI to read `MAPACTA.md`. If neither exists, it creates `AGENTS.md` |

If your project already existed, Claude asks for permission before leaving anything in it, unless you are the one asking for the map.

You can carry on with another AI that does not have Mapacta: tell it to read `MAPACTA.md` before it starts. That file asks it to keep the comments up to date. The map is updated the next time you work with Mapacta.

## Your data

- **It does not use the internet.** It never sends your code, your conversation or anything else to anyone, not even to whoever made it.
- **It does not open hidden files,** such as `.env`, where passwords and keys usually live. It does read the rest, including the ones Git ignores.
- **It tries to keep every password and key off the map:** from a marked line it keeps the name and leaves the value out. Even so, if you wrote a password inside the code, check the map before sharing it.
- **It does not write outside your project's folder.**
- **What you decide is written in your project.** If you publish the page, the folder or the repository, anyone can read it, including the comments in the code.

## What it needs

- **In Claude, on the web or in the desktop app:** the option *Code execution and file creation* or *Create and edit files* turned on, in *Settings › Capabilities*. Keep the ZIP Claude gives you and upload it when you want to continue another day.
- **In Claude Code:** Node 22 or later, which is free and can be downloaded from [nodejs.org](https://nodejs.org). Without it, Claude still writes your code and leaves the comments, but it cannot draw the map. If it asks for permission to run `mapacta.cjs`, that is the program that draws it.

It uses a little more of your usage limit, because Claude writes the comments and reads the summary before starting.

## If something goes wrong

| What happens | What to do |
|---|---|
| “Mapacta needs Node 22…” or `node: command not found` | Install Node and open Claude Code again |
| “MAPACTA.md already exists and Mapacta did not create it” | You already had a file with that name. Rename it and ask for the map again |
| The map is empty | Say: “Mark the main parts of this project and show me the map” |
| The map has warnings | Say: “Fix the Mapacta warnings” |
| “Mapacta does not know what else this change may affect” | It can work this out in JavaScript and TypeScript, but not always. Ask Claude to check |

## Remove it

- **From a project:** tell Claude “remove Mapacta”. By hand: delete `MAPACTA.html`, `MAPACTA.md`, the `.mapacta` folder and the line in `AGENTS.md` and `CLAUDE.md`. Delete the `@atlas` comments too: if you leave them and keep the plugin, the map will come back without asking you.
- **From your account:** remove the plugin on the same page where you installed it or, in Claude Code, with `/plugin`. Projects where it was already used keep their files.

## Help

Write in [Issues](https://github.com/Tamecdose/mapacta/issues), with a free GitHub account, and say what you asked Claude for and what you got. Do not paste passwords, keys or private data: anyone can see what you write there.

If you write code and want to see how it is made, start with [DESARROLLO.md](https://github.com/Tamecdose/mapacta/blob/main/DESARROLLO.md) (in Spanish).

## License

Apache 2.0, © 2026 the Mapacta authors. It includes TypeScript, by Microsoft, under the same license.
