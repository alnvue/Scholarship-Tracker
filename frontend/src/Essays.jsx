import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { MAIN_THEMES, wordCount, sentenceCount, limitNote, checkText, pickFixes } from "./textTools.js";
import EssayEditor from "./editor/EssayEditor.jsx";
import { Dropdown, MenuItem } from "./editor/Dropdown.jsx";
import { EdIcon } from "./editor/icons.jsx";
import { PAPERS } from "./editor/options.js";
import EssayLibrary from "./essays/EssayLibrary.jsx";
import PromptFinder from "./essays/PromptFinder.jsx";
import WritingCheck from "./essays/WritingCheck.jsx";
import { useEssayDraft, BLANK } from "./essays/useEssayDraft.js";
import { listEssays, listScholarships, createEssay, updateEssay, deleteEssay } from "./essays/api.js";
import { FORMATS, downloadEssay } from "./essays/download.js";
import { clearBackup, needsRecovery, readBackup } from "./essays/backup.js";
import { printEssay } from "./essays/print.js";
import "./essays/essays.css";

// Essays saved before the editor upgrade may only have plain text. Turn it into paragraphs.
function textToHtml(text) {
  const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .split(/\r?\n/)
    .map((line) => `<p>${escape(line)}</p>`)
    .join("");
}

const PAPER_KEY = "essayPaper";

function loadPaper() {
  try {
    return PAPERS.find((p) => p.key === localStorage.getItem(PAPER_KEY)) || PAPERS[0];
  } catch {
    return PAPERS[0];
  }
}

const STATUS_TEXT = {
  saving: "Saving…",
  unsaved: "Unsaved changes",
  error: "Couldn't save",
};

// `active` is false while another page of the app is showing
function Essays({ active = true }) {
  const [essays, setEssays] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [scholarships, setScholarships] = useState([]);
  const [tab, setTab] = useState("library");
  const [prompt, setPrompt] = useState("");
  const [limit, setLimit] = useState("");
  const [customTag, setCustomTag] = useState("");
  const [paper, setPaper] = useState(loadPaper);
  const [pages, setPages] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const [recovered, setRecovered] = useState(""); // title of an essay brought back from a safety copy
  const [toast, setToast] = useState(0); // goes up with each "Saved!" pop-up; 0 means hidden
  const editorRef = useRef(null);

  // Put a saved essay into the list (or replace its old copy), newest first
  const upsert = useCallback((essay) => {
    setEssays((list) => {
      const rest = list.filter((e) => e.id !== essay.id);
      return [essay, ...rest].sort((a, b) => (b.updated_at || "").localeCompare(a.updated_at || ""));
    });
  }, []);

  const doc = useEssayDraft({ onSaved: upsert });
  const { draft } = doc;

  // Save when you go to the Library tab or another page of the app
  const { flush } = doc;
  useEffect(() => {
    if (!active || tab !== "document") flush();
  }, [active, tab, flush]);

  // Load the essays. If the server is off, keep trying until it's back.
  const backup = useRef(undefined);
  if (backup.current === undefined) backup.current = readBackup();
  useEffect(() => {
    let timer;
    let stopped = false;

    // Bring back writing from last time that never reached the server
    async function recover(list) {
      const found = backup.current;
      backup.current = null;
      if (!found) return;
      if (needsRecovery(found, list)) {
        const { essay } = found;
        upsert(essay.id === null ? await createEssay(essay) : await updateEssay(essay.id, essay));
        setRecovered(essay.title.trim() || "Untitled essay");
      }
      if (readBackup()?.time === found.time) clearBackup();
    }

    function load() {
      listEssays()
        .then((data) => {
          if (stopped) return;
          const list = Array.isArray(data) ? data : [];
          setEssays(list);
          setLoadError("");
          recover(list).catch(() => {}); // the safety copy stays for next time
        })
        .catch((err) => {
          if (stopped) return;
          setLoadError(err.message);
          timer = setTimeout(load, 5000);
        });
    }

    load();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [upsert]);

  useEffect(() => {
    listScholarships()
      .then((data) => setScholarships(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  // Hide the "Saved!" pop-up after a moment
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(0), 2000);
    return () => clearTimeout(timer);
  }, [toast]);

  // The Save button and Ctrl+S. Autosave stays quiet, so the pop-up only answers a save you asked for.
  async function saveNow() {
    const alreadySaved = doc.status === "saved" && draft.id !== null;
    if (!alreadySaved) {
      const wasSaving = doc.status === "saving";
      if (!(await doc.save())) return;
      // An autosave was already running, so save again to include anything typed since it started
      if (wasSaving && !(await doc.save())) return;
    }
    setToast((n) => n + 1);
  }

  // ----- Opening, creating, renaming, duplicating, deleting -----

  async function openEssay(essay) {
    if (draft.id !== null && essay.id === draft.id) {
      setTab("document");
      return;
    }
    if (!(await doc.settle())) return;
    doc.load(essay);
    setTab("document");
  }

  async function newEssay() {
    if (!(await doc.settle())) return;
    doc.load(BLANK);
    setTab("document");
  }

  async function renameEssay(essay, title) {
    if (essay.id === draft.id) {
      doc.update({ title }); // the open essay autosaves with its new name
      return;
    }
    try {
      upsert(await updateEssay(essay.id, { ...essay, title }));
    } catch (err) {
      alert(err.message);
    }
  }

  async function duplicateEssay(essay) {
    const source = essay.id === draft.id ? draft : essay; // copy the latest text if it's open
    try {
      upsert(await createEssay({ ...source, title: `Copy of ${source.title.trim() || "Untitled essay"}` }));
    } catch (err) {
      alert(err.message);
    }
  }

  async function removeEssay(essay) {
    if (!window.confirm(`Delete "${essay.title || "Untitled essay"}"? This can't be undone.`)) return;
    try {
      await deleteEssay(essay.id);
      setEssays((list) => list.filter((e) => e.id !== essay.id));
      if (essay.id === draft.id) doc.load(BLANK);
    } catch (err) {
      alert(err.message);
    }
  }

  function changePaper(key) {
    setPaper(PAPERS.find((p) => p.key === key));
    try {
      localStorage.setItem(PAPER_KEY, key);
    } catch {
      // storage unavailable, ignore
    }
  }

  async function print() {
    try {
      await printEssay(editorRef.current.getPages(), draft.title);
    } catch (err) {
      alert(`Printing didn't work. ${err.message}`);
    }
  }

  async function download(format) {
    setDownloading(true);
    try {
      await downloadEssay(editorRef.current.getPages(), draft.title, format);
    } catch (err) {
      alert(`The download didn't work. ${err.message}`);
    } finally {
      setDownloading(false);
    }
  }

  // ----- Tags -----

  function toggleTag(tag) {
    doc.update({ themes: draft.themes.includes(tag) ? draft.themes.filter((t) => t !== tag) : [...draft.themes, tag] });
  }

  function addCustomTag() {
    const tag = customTag.trim().replace(/,/g, "");
    if (tag && !draft.themes.includes(tag)) doc.update({ themes: [...draft.themes, tag] });
    setCustomTag("");
  }

  const customTags = draft.themes.filter((t) => !MAIN_THEMES.includes(t));

  // ----- Writing check (runs after a pause in typing, so typing stays fast) -----

  const checkedText = useDeferredValue(draft.content);
  const issues = useMemo(() => checkText(checkedText), [checkedText]);
  const fixes = useMemo(() => pickFixes(issues), [issues]);
  const checkIsCurrent = checkedText === draft.content;

  const words = wordCount(draft.content);
  const limitNum = Number(limit) || 0;
  const statusText = doc.status === "saved" ? (draft.id !== null ? "All changes saved" : "") : STATUS_TEXT[doc.status];

  return (
    <div className="essays">
      {loadError && <div className="banner t-danger">{loadError}</div>}

      {recovered && (
        <div className="banner t-ok essay-recovered">
          <span>Recovered your latest changes to "{recovered}". They're saved in your library now.</span>
          <button type="button" className="btn btn-sm" onClick={() => setRecovered("")}>
            OK
          </button>
        </div>
      )}

      <div className="doc-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "library"} className={tab === "library" ? "active" : ""} onClick={() => setTab("library")}>
          Library
        </button>
        <button type="button" role="tab" aria-selected={tab === "document"} className={tab === "document" ? "active" : ""} onClick={() => setTab("document")}>
          {draft.title.trim() || "Untitled essay"}
          {doc.dirty && <span className="tab-dot" aria-label="unsaved changes" />}
        </button>
      </div>

      {/* ---------- Library ---------- */}
      <div hidden={tab !== "library"}>
        <EssayLibrary
          essays={essays}
          openId={draft.id}
          onOpen={openEssay}
          onNew={newEssay}
          onRename={renameEssay}
          onDuplicate={duplicateEssay}
          onDelete={removeEssay}
        />
        <PromptFinder
          essays={essays}
          scholarships={scholarships}
          prompt={prompt}
          setPrompt={setPrompt}
          limit={limit}
          setLimit={setLimit}
          onOpen={openEssay}
        />
      </div>

      {/* ---------- Document (stays mounted so nothing is lost when switching tabs) ---------- */}
      <div hidden={tab !== "document"}>
        <div className="card doc-head">
          <div className="doc-head-top">
            <input
              className="doc-title"
              placeholder="Untitled essay"
              aria-label="Essay title"
              value={draft.title}
              onChange={(e) => doc.update({ title: e.target.value })}
            />
            <div className="doc-actions">
              {statusText && (
                <span className={`save-status s-${doc.status}`} role="status">
                  {statusText}
                </span>
              )}
              {doc.status === "error" && (
                <button className="btn btn-sm" onClick={doc.save}>
                  Retry
                </button>
              )}
              <button
                className="btn btn-sm"
                title="Save now (Ctrl+S)"
                onClick={saveNow}
                disabled={!doc.canSave || doc.status === "saving"}
              >
                Save
              </button>
              {draft.content.trim() && (
                <Dropdown
                  title="Download this essay"
                  className="btn btn-sm doc-download"
                  align="right"
                  width={200}
                  label={
                    <>
                      <EdIcon name="download" size={14} /> {downloading ? "Downloading…" : "Download"}
                    </>
                  }
                >
                  {(close) =>
                    FORMATS.map((f) => (
                      <MenuItem
                        key={f.key}
                        onPick={() => {
                          close();
                          if (!downloading) download(f.key);
                        }}
                      >
                        {f.label}
                      </MenuItem>
                    ))
                  }
                </Dropdown>
              )}
              <button className="btn btn-sm" onClick={newEssay}>
                New
              </button>
              {draft.id !== null && (
                <>
                  <button className="btn btn-sm" onClick={() => duplicateEssay(draft)}>
                    Duplicate
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => removeEssay(draft)}>
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>

          {doc.status === "error" && (
            <div className="banner t-danger" style={{ margin: "10px 0 0" }}>
              {doc.error} Your changes are still here and will save when the server is reachable.
            </div>
          )}

          <div className="doc-tags" aria-label="Theme tags">
            {MAIN_THEMES.map((tag) => (
              <button key={tag} type="button" className={`chip${draft.themes.includes(tag) ? " on" : ""}`} aria-pressed={draft.themes.includes(tag)} onClick={() => toggleTag(tag)}>
                {tag}
              </button>
            ))}
            {customTags.map((tag) => (
              <button key={tag} type="button" className="chip on" title="Remove tag" onClick={() => toggleTag(tag)}>
                {tag} ×
              </button>
            ))}
            <input
              className="chip-input"
              placeholder="+ Add tag"
              aria-label="Add your own theme tag"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              onBlur={addCustomTag}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustomTag();
                }
              }}
            />
          </div>
        </div>

        <EssayEditor
          key={doc.docKey}
          ref={editorRef}
          html={draft.html || textToHtml(draft.content)}
          onLoad={doc.editorLoaded}
          onChange={doc.editorChanged}
          onSaveShortcut={saveNow}
          onPrint={print}
          paper={paper}
          onPaper={changePaper}
          onPages={setPages}
          pageNumbers={draft.page_numbers}
          onPageNumbers={(page_numbers) => doc.update({ page_numbers })}
        />

        <div className="doc-stats" aria-live="polite">
          {pages} {pages === 1 ? "page" : "pages"} · {words} {words === 1 ? "word" : "words"} · {draft.content.length} characters · {sentenceCount(draft.content)}{" "}
          {sentenceCount(draft.content) === 1 ? "sentence" : "sentences"}
          {limitNum > 0 && <span className={words > limitNum ? "over" : "under"}> · {limitNote(words, limitNum)}</span>}
        </div>

        <WritingCheck
          text={checkedText}
          issues={issues}
          fixes={fixes}
          onShow={(issue) => checkIsCurrent && editorRef.current?.selectRange(issue.start, issue.end)}
          onFix={(issue) => checkIsCurrent && editorRef.current?.replaceRanges([issue])}
          onFixAll={() => checkIsCurrent && editorRef.current?.replaceRanges(fixes)}
        />
      </div>

      <div className="save-toast-area" role="status">
        {toast > 0 && (
          <div key={toast} className="save-toast">
            Saved!
          </div>
        )}
      </div>
    </div>
  );
}

export default Essays;
