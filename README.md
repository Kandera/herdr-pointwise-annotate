# herdr-pointwise-annotate

Pointwise Annotate, a mod for the [Herdr](https://herdr.dev) desktop app: select text in a terminal, right-click → **Annotate**, write a note to each quote, and send everything to the agent in that terminal as one message.

![Pointwise Annotate](preview.png)

English, or German (*Anmerkung*) when your system UI language is German.

## Install

Ask your agent in Herdr to add the mod from this repository. It follows Herdr's own steps (see `~/.config/herdr-app/AGENTS.md`) and `RECIPE.md`.

By hand:

1. Copy `mods/pointwise-annotate` and `mods/menu-pointwise-annotate` into `~/.config/herdr-app/mods/`.
2. In the layout you use (`~/.config/herdr-app/layouts/<name>.json`), add to the root object:
   ```json
   "terminal_menu": "menu-pointwise-annotate"
   ```
   For a shipped layout, clone it first (`herdr-app do layout.clone ...`) and edit the clone.
3. `herdr-app check ~/.config/herdr-app/mods/pointwise-annotate` and `.../menu-pointwise-annotate`.

To remove it, delete the `terminal_menu` line and both folders.

## Use

- **Hold Shift while dragging** to select in programs that take the mouse (Claude Code, vim, …). Otherwise the program selects on its own, Herdr sees no selection and the menu item doesn't show.
- Right-click → *Annotate*, write the note, select the next passage, and so on. Notes are kept when you close the window.
- *Send* hands the message to `hc send`. It waits while you are typing (`draft_wait` in herdr-core's `config.toml`, 60 s by default; typing in the window counts). `draft_wait = 5` makes it near-instant.
- Limits: 20 quotes at once, all from one terminal.

## What it runs

`hc send` for the message, and once per run a language check: `reg query` (Windows), `defaults read` (macOS) or the `LANG` variables (Linux). No network.

## License

Apache-2.0. `mods/menu-pointwise-annotate` is a modified copy of the `menu` mod shipped with Herdr (Apache-2.0); see `NOTICE`.
