import { Extension, textInputRule } from "@tiptap/react";

// Small fixes while typing, like Word's AutoCorrect. Press Backspace or Ctrl+Z right after one to undo it.
export const AutoFormat = Extension.create({
  name: "autoFormat",

  addInputRules() {
    const rule = (find, replace) => textInputRule({ find, replace });
    return [
      rule(/--$/, "—"),
      rule(/\.\.\.$/, "…"),
      rule(/(?:^|[\s{[(<'‘“—])(")$/, "“"),
      rule(/"$/, "”"),
      rule(/(?:^|[\s{[(<"“‘—])(')$/, "‘"),
      rule(/'$/, "’"),
      rule(/(?:^|\s)(i)\s$/, "I"),
      rule(/\(c\)$/i, "©"),
      rule(/\(tm\)$/i, "™"),
    ];
  },
});
