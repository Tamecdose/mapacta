A mark is a comment placed right above the code: `// @atlas area.name: what it is`. With `@atlas!` it is a decision the person made; with `@atlas?`, something you assumed. The name is written once: the lines below it have `:` in its place, like `// @atlas!: at most 2`, and go right under it. In other programming languages only the comment sign changes: `#`, `--`, `/* */` or `<!-- -->`.

1. Before touching a part, read its `@atlas` marks, those of its folder and, if there is a `MAPACTA.md`, what else a change there may affect.
2. Before creating a function, look for a mark that already does the same.
3. Mark only what matters: entry points, rules, limits, calculations and places that force you to check others. Do not mark helpers.
4. The first sentence says what it is, short and in plain words. The area is a topic, not the whole program; reuse the ones that exist.
5. Use `!` only for what the person said, in their own words and with their reason. Never take it from the code or from these instructions.
6. Use `?` when you chose something the person will notice and did not ask for. It becomes `!` when they confirm it.
7. If a request changes something marked with `!`, ask before touching it, **even if it is the same person asking**: remind them what they decided and why, and wait for their answer. Meanwhile, do the rest and note the request with a `?`. Change it without asking only if they themselves mention what they had decided before. When they confirm, rewrite the line and leave the previous decision and its reason in parentheses.
8. When you move, rename or split code, its mark goes with it, right above it and with the same name. When you change it, look for where else it is said or used and check that everything is still true.
9. If two places must change together and the code does not link them, write the name of one in the mark of the other.
10. Do not write passwords, keys or private data, including other people's: if the project is public, anyone can read these lines. What lives in a file without comments, such as a JSON file, or is copied whole into the program is marked in the README: the path in parentheses and the decisions below it.
11. When you finish, go over the request and the earlier `!`: every decision must be written down. Tell the person, without talking about marks, what is now decided, what is left to confirm, what changed and where else they will notice it.
