// Pointwise Annotate: quotes selected in one terminal (collected by the "Annotate" item of
// the "menu-pointwise-annotate" right-click menu), each with a note, sent as one message to
// the program in that terminal (hc send). Runs as a window (openOverlay kind "window").
//
// Shared state: shared("pointwise-annotate") = { terminal, items: [{ id, quote }], focus? },
// notes in shared("pointwise-annotate-notes") = { [id]: text }, language in shared("pointwise-annotate-lang").

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, TextareaState, Textarea } from "gpui-base";
import { props, closeOverlay, theme, terminals, shared, setShared, hc, notify } from "herdr";

const KEY = "pointwise-annotate";
const MAX = 20;

// German when the system UI language is German (detected by menu-pointwise-annotate), else English.
const TEXT = {
  en: {
    title: "Annotations",
    placeholder: "Note …",
    empty: "Select text in a terminal (Shift+drag in programs that take the mouse), then right-click → Annotate.",
    count: (n) => `${n} quote${n === 1 ? "" : "s"}`,
    discard: "Discard",
    send: "Send",
    sending: "Sending …",
    waiting: "Sends once you have stopped typing for a few seconds …",
    header: "Notes on your text:",
    sent: "Annotations sent",
    failed: "Annotations not sent",
  },
  de: {
    title: "Anmerkungen",
    placeholder: "Anmerkung …",
    empty: "Text im Terminal markieren (in Programmen, die die Maus nehmen, mit Shift ziehen), dann Rechtsklick → Anmerkung.",
    count: (n) => `${n} Stelle${n === 1 ? "" : "n"}`,
    discard: "Verwerfen",
    send: "Absenden",
    sending: "Sende …",
    waiting: "Sendet, sobald du ein paar Sekunden nicht getippt hast …",
    header: "Anmerkungen zu deinem Text:",
    sent: "Anmerkungen gesendet",
    failed: "Anmerkungen nicht gesendet",
  },
};
function tr() {
  return TEXT[shared("pointwise-annotate-lang")] ?? TEXT.en;
}

function current() {
  const s = shared(KEY);
  return s && Array.isArray(s.items) ? s : { terminal: null, items: [] };
}

// Notes live in shared state too: localStorage is per window instance, and the menu
// reopens (replaces) the window for every new item.
const NOTES = "pointwise-annotate-notes";
function getNote(id) {
  return (shared(NOTES) ?? {})[id] ?? "";
}
function setNote(id, text) {
  setShared(NOTES, { ...(shared(NOTES) ?? {}), [id]: text });
}
function dropNotes(keep) {
  const all = shared(NOTES) ?? {};
  setShared(NOTES, Object.fromEntries(Object.entries(all).filter(([id]) => keep.has(id))));
}

// The message: every quote as a Markdown quote, its note below it.
function message(items, notes) {
  const parts = items.map((it) => {
    const quote = it.quote.split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n");
    const note = (notes.get(it.id) ?? "").trim();
    return note ? `${quote}\n\n${note}` : quote;
  });
  return `${tr().header}\n\n${parts.join("\n\n")}`;
}

export default class Annotate extends View {
  // Textareas need a live host call (init or an event handler, never render), so a
  // fixed pool is made up front: item i of the list uses slot i.
  init(_props, _cx) {
    this.focusedSlot = null;
    this.sending = false;
    this.slots = [];
    const items = current().items;
    for (let i = 0; i < MAX; i++) {
      const st = TextareaState.new({ placeholder: tr().placeholder });
      st.set_auto_grow(2, 8);
      st.on("change", () => {
        const it = current().items[i];
        if (it) setNote(it.id, st.value());
      });
      st.on("focus", (_e, cx) => { this.focusedSlot = i; cx.notify(); });
      st.on("blur", (_e, cx) => { if (this.focusedSlot === i) this.focusedSlot = null; cx.notify(); });
      this.slots.push(st);
    }
    this.load(items);
    // The menu reopens this window for every new item: that item takes the keyboard.
    const f = items.findIndex((it) => it.id === current().focus);
    if (f >= 0 && f < MAX) this.slots[f].focus();
  }

  // Put each item's stored note into its slot, empty the rest.
  load(items) {
    this.slots.forEach((st, i) => {
      const v = items[i] ? getNote(items[i].id) : "";
      if (st.value() !== v) st.set_value(v);
    });
    this.loadedIds = items.map((it) => it.id).join(",");
  }

  notes() {
    return new Map(current().items.map((it, i) => [it.id, this.slots[i]?.value() ?? ""]));
  }

  clear() {
    dropNotes(new Set());
    setShared(KEY, { terminal: null, items: [] });
    this.load([]);
  }

  remove(id) {
    const cur = current();
    const items = cur.items.filter((it) => it.id !== id);
    dropNotes(new Set(items.map((it) => it.id)));
    setShared(KEY, { terminal: cur.terminal, items });
    this.load(items);
  }

  close() {
    closeOverlay(props()?.overlay);
  }

  send(cx) {
    const cur = current();
    if (!cur.terminal || !cur.items.length || this.sending) return;
    const text = message(cur.items, this.notes());
    this.sending = true;
    cx.notify();
    cx.spawn(async (cx) => {
      let r;
      try {
        r = await hc(["send", cur.terminal, text]);
      } catch (e) {
        r = { code: 1, stdout: "", stderr: String(e) };
      }
      this.sending = false;
      if (r.code === 0) {
        this.clear();
        notify({ title: tr().sent, level: "success", timeout: 3000 });
        this.close();
      } else {
        notify({ title: tr().failed, body: (r.stderr || r.stdout).trim().slice(0, 300), level: "error" });
      }
      cx.notify();
    });
  }

  button(id, label, t, onClick, primary = false) {
    return div()
      .id(id)
      .px(12)
      .h(28)
      .flex()
      .items_center()
      .rounded(6)
      .text_size(12.5)
      .when(primary, (el) => el.bg(t.solid).text_color(t.solid_foreground))
      .when(!primary, (el) => el.border_1().border_color(t.border).text_color(t.foreground).hover((s) => s.bg(t.hover)))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => onClick(cx))
      .child(label);
  }

  render(cx) {
    const t = theme();
    const cur = current();

    const term = terminals().find((x) => x.address === cur.terminal);
    const target = term ? term.name || term.address : cur.terminal;

    const header = h_flex()
      .h(36)
      .px(12)
      .gap(8)
      .items_center()
      .border_b_1()
      .border_color(t.border)
      .child(svg("mods/workspace-chrome/square-pen.svg").size(14).text_color(t.muted))
      .child(div().flex_1().text_size(13).font_semibold().text_color(t.foreground).child(target ? `${tr().title} → ${target}` : tr().title))
      .child(
        div()
          .id("x")
          .p(4)
          .rounded(4)
          .hover((s) => s.bg(t.hover))
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click(() => this.close())
          .child(svg("mods/workspace-chrome/x.svg").size(14).text_color(t.muted)),
      );

    const body = cur.items.length
      ? v_flex()
          .id("list")
          .flex_1()
          .min_h(0)
          .overflow_y_scrollbar()
          .p(12)
          .gap(14)
          .children(
            cur.items.map((it, i) =>
              v_flex()
                .gap(6)
                .child(
                  h_flex()
                    .gap(8)
                    .items_start()
                    .child(div().text_size(11.5).text_color(t.dim).w(18).flex_none().child(`${i + 1}.`))
                    .child(
                      div()
                        .flex_1()
                        .min_w(0)
                        .pl(8)
                        .border_l_2()
                        .border_color(t.accent)
                        .text_size(12)
                        .text_color(t.muted)
                        .child(it.quote),
                    )
                    .child(
                      div()
                        .id(`rm-${it.id}`)
                        .p(3)
                        .rounded(4)
                        .flex_none()
                        .hover((s) => s.bg(t.hover))
                        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                        .on_click(() => this.remove(it.id))
                        .child(svg("mods/workspace-chrome/x.svg").size(12).text_color(t.dim)),
                    ),
                )
                .when(i < MAX, (el) => el.child(
                  div()
                    .pl(26)
                    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
                    .child(
                      Textarea.new(this.slots[i])
                        .id(`ta-${it.id}`)
                        .w_full()
                        .px(8)
                        .py(6)
                        .rounded(6)
                        .border_1()
                        .border_color(this.focusedSlot === i ? t.accent : t.border)
                        .bg(t.background)
                        .text_size(12.5)
                        .text_color(t.foreground),
                    ),
                )),
            ),
          )
      : v_flex()
          .flex_1()
          .items_center()
          .justify_center()
          .p(20)
          .text_size(12.5)
          .text_color(t.muted)
          .child(tr().empty);

    const footer = h_flex()
      .h(48)
      .px(12)
      .gap(8)
      .items_center()
      .justify_end()
      .border_t_1()
      .border_color(t.border)
      .child(div().flex_1().text_size(11.5).text_color(this.sending ? t.muted : t.dim).child(
        this.sending
          ? tr().waiting
          : cur.items.length ? tr().count(cur.items.length) : ""))
      .when(cur.items.length > 0, (el) =>
        el
          .child(this.button("discard", tr().discard, t, () => { this.clear(); this.close(); }))
          .child(this.button("send", this.sending ? tr().sending : tr().send, t, (cx) => this.send(cx), true)),
      );

    return v_flex().id("root").size_full().bg(t.popover).child(header).child(body).child(footer);
  }
}
