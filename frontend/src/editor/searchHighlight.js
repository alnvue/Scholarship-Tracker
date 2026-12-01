import { Extension } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export const searchKey = new PluginKey("searchHighlight");

// Paints find-and-replace matches yellow without changing the essay itself.
// The find bar sends the match positions with: tr.setMeta(searchKey, [{ from, to, current }])
export const SearchHighlight = Extension.create({
  name: "searchHighlight",

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: searchKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old) {
            const ranges = tr.getMeta(searchKey);
            if (ranges) {
              return DecorationSet.create(
                tr.doc,
                ranges.map((r) => Decoration.inline(r.from, r.to, { class: r.current ? "search-hit current" : "search-hit" })),
              );
            }
            return old.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations: (state) => searchKey.getState(state),
        },
      }),
    ];
  },
});
