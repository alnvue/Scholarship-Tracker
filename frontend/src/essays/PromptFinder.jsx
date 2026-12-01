import { useMemo } from "react";
import { detectThemes, limitNote, wordCount } from "../textTools.js";

// "Find an essay for a prompt": paste a prompt, see which saved essays are tagged with its themes
export default function PromptFinder({ essays, scholarships, prompt, setPrompt, limit, setLimit, onOpen }) {
  const detected = useMemo(() => detectThemes(prompt), [prompt]);

  const ranked = useMemo(() => {
    if (detected.length === 0) return [];
    return essays
      .map((essay) => {
        const tags = essay.themes.map((t) => t.toLowerCase());
        return { essay, tagMatches: detected.filter((d) => tags.includes(d.toLowerCase())) };
      })
      .filter((item) => item.tagMatches.length > 0)
      .sort((a, b) => b.tagMatches.length - a.tagMatches.length);
  }, [essays, detected]);

  const limitNum = Number(limit) || 0;

  function fillFromScholarship(id) {
    const s = scholarships.find((item) => String(item.id) === id);
    if (s) setPrompt([s.name, s.description, s.requirements].filter(Boolean).join(". "));
  }

  return (
    <div className="card lib-card">
      <div className="card-head">
        <h2 className="card-title">Find an essay for a prompt</h2>
      </div>

      <div className="finder-grid">
        <select className="input" value="" onChange={(e) => fillFromScholarship(e.target.value)} aria-label="Fill from a saved scholarship">
          <option value="">Fill from a saved scholarship (optional)</option>
          {scholarships.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          className="input"
          type="number"
          min="0"
          placeholder="Word limit (optional)"
          aria-label="Word limit"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
        />
      </div>

      <textarea
        className="textarea"
        rows={3}
        placeholder="Paste the scholarship's essay prompt here"
        aria-label="Essay prompt"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />

      <div className="finder-results">
        {!prompt.trim() && <p className="muted-text">Paste a prompt to see which of your essays fits its theme.</p>}
        {prompt.trim() && detected.length === 0 && (
          <p className="muted-text">I couldn't tell which theme this prompt is about. Browse your essays below.</p>
        )}
        {detected.length > 0 && (
          <p className="muted-text">
            Themes this prompt seems to ask for: <strong>{detected.join(", ")}</strong>
            {ranked.length === 0 && <> · none of your essays are tagged with these yet.</>}
          </p>
        )}

        {ranked.slice(0, 3).map(({ essay, tagMatches }) => (
          <div key={essay.id} className="row">
            <div className="row-main">
              <div className="row-title">{essay.title}</div>
              <div className="row-sub">
                Tagged {tagMatches.join(", ")} · {wordCount(essay.content)} words
                {limitNum > 0 && <> · {limitNote(wordCount(essay.content), limitNum)}</>}
              </div>
            </div>
            <button className="btn btn-sm" onClick={() => onOpen(essay)}>
              Open
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
