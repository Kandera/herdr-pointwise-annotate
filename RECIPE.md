# Pointwise Annotate

Select text in a terminal, right-click and pick **Annotate** (German systems: **Anmerkung**). A window collects every quote with a note field below it. **Send** delivers all quotes and notes as one message to the agent in that terminal. It is made for answering an agent point by point: mark three of its proposals, write what you think of each, send once.

![Pointwise Annotate](preview.png)

## What you see

- **Terminal right-click menu:** Herdr's usual menu with one more pane item, *Annotate* (pen icon `square-pen`), shown only while the clicked terminal has a Herdr text selection.
- **Annotate window:** a floating window (`openOverlay` kind `window`, key `pointwise-annotate`, 560×520 px, kept across restarts) on the theme's `popover` background.
  - Header, 36 px: pen icon, `Annotations → <terminal name>`, × to close.
  - List, scrolling: numbered entries. Each entry is the quote (12 px, `muted`, 2 px `accent` left border, × to remove it) and below it an auto-growing textarea (2–8 rows, `border`, `accent` border while focused).
  - Footer, 48 px: the count (`2 quotes`), *Discard* and *Send* (primary, `solid`).
  - Empty: a hint how to select and annotate.
- Texts are English, or German when the system UI language is German.

## How it behaves

- Right-click → *Annotate* reads the selection (`terminals()[].selection`, rows via `terminalRows`), turns it into text and appends it as a quote. The selection is cleared, the window opens (or is replaced in place) and the new quote's note field takes the keyboard.
- Quotes from a second terminal are refused while notes for the first one are pending (toast). At most 20 quotes.
- Notes survive closing the window and restarting Herdr.
- *Send* runs `hc send <terminal> <message>`. The message is:

  ```
  Notes on your text:

  > quote line
  > quote line

  note
  ```

  On success the window empties and closes with a success toast; on failure an error toast shows hc's output and everything stays.
- While sending the footer says it waits: `hc send` holds a message while the person types (`draft_wait`, default 60 s after the last key; typing in this window counts).
- *Discard* empties the list and closes the window.

## Built from

- `mods/menu-pointwise-annotate`: a clone of the shipped `menu` (herdr-app 0.1.20, `herdr-app do mod.clone --name menu --as menu-pointwise-annotate`). Additions are marked `ANNOTATE`: texts in both languages, `detectLang()`, `selectionText()`, `selectionOf()`, `addAnnotation()`, the pane item, its icon and its branch in `choose`. Activated by `"terminal_menu": "menu-pointwise-annotate"` on the layout root.
- `mods/pointwise-annotate`: the window, `place: "none"`.
- Shared state (`shared`/`setShared`): `pointwise-annotate` = `{ terminal, items: [{ id, quote }], focus }`, `pointwise-annotate-notes` = `{ [id]: text }`, `pointwise-annotate-lang` = `"en" | "de"`.
- herdr functions: `terminals`, `focused`, `terminalRows`, `run("terminal.clear_selection")`, `openOverlay`, `closeOverlay`, `notify`, `hc`, `exec`, `window().platform`, `theme`.
- Programs: `hc send` (the message), and once per run for the language: `reg query HKCU\Control Panel\Desktop /v PreferredUILanguages` (Windows, fallback `International\LocaleName`), `defaults read -g AppleLanguages` (macOS), `$LANGUAGE`/`$LC_ALL`/`$LC_MESSAGES`/`$LANG` (Linux).
- Icons from the shipped `workspace-chrome` mod (`square-pen.svg`, `x.svg`).

## Watch out

- Programs that take the mouse (Claude Code, vim, …) make their own selection on a plain drag; Herdr's selection stays empty and the item doesn't show. **Hold Shift while dragging.**
- `TextareaState.new` and `.focus()` need a live host call: `init` or an event handler, not `render` and not a `cx.spawn` task (silently nothing). Hence a pool of 20 textareas made in `init`, item *i* uses slot *i*.
- `localStorage` is per window instance: opening the window again with the same key starts empty. Notes therefore live in `shared`.
- Reopening the window with the same key replaces it and runs `init` again; that is where the new quote's field is focused.
- There is no `Intl` and no `navigator` in the runtime, so the language comes from the system via `exec`.
- The message goes to `hc send` as one argument: on Windows a command line holds about 32,000 characters, so very long selections fail to send (error toast, nothing lost).
- `menu-pointwise-annotate` is a copy: it doesn't follow later changes to Herdr's `menu`. Carry the `ANNOTATE` blocks over to a fresh clone when needed.

## Done when

- With text selected by Shift+drag in a terminal running an agent, right-click shows *Annotate*; without a selection it doesn't.
- Two quotes from the same terminal show in the window, each with its note field; the second one has the keyboard right after picking *Annotate*.
- Text typed into note 1 is still there after adding quote 2.
- *Send* delivers one message with both quotes as `>` blocks and their notes below; the window closes.
- On a German system the item reads *Anmerkung* and the window *Anmerkungen*; elsewhere *Annotate* / *Annotations*.
- `herdr-app check mods/pointwise-annotate` and `herdr-app check mods/menu-pointwise-annotate` pass.
