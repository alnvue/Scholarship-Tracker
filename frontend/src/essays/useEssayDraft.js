import { useCallback, useEffect, useRef, useState } from "react";
import { createEssay, updateEssay } from "./api.js";

export const BLANK = { id: null, title: "", themes: [], content: "", html: "", page_numbers: null };

const AUTOSAVE_DELAY = 1500; // wait this long after the last change before saving
const RETRY_DELAY = 10000; // after a failed save, try again this often

// A fingerprint of everything that gets saved, to tell whether there are unsaved changes
const fingerprint = (e) => JSON.stringify([e.id, e.title.trim(), e.themes, e.html, e.page_numbers ?? null]);

// Keeps track of the essay being edited and saves it automatically.
// status is one of: "saved", "unsaved", "saving", "error", "needs-title"
export function useEssayDraft({ onSaved }) {
  const [draft, setDraft] = useState(BLANK);
  const [savedPrint, setSavedPrint] = useState(fingerprint(BLANK));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [docKey, setDocKey] = useState(0); // changes whenever a different essay is opened

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const docKeyRef = useRef(docKey);
  docKeyRef.current = docKey;
  const inFlight = useRef(null);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  const dirty = fingerprint(draft) !== savedPrint;
  const hasTitle = draft.title.trim() !== "";

  let status = "saved";
  if (saving) status = "saving";
  else if (error && dirty) status = "error";
  else if (dirty && !hasTitle) status = "needs-title";
  else if (dirty) status = "unsaved";

  // Saves the current draft. Resolves to true when the server confirms it.
  const save = useCallback(() => {
    if (inFlight.current) return inFlight.current;

    const snapshot = draftRef.current;
    if (!snapshot.title.trim()) return Promise.resolve(false);

    const openedKey = docKeyRef.current;
    setSaving(true);

    const job = (async () => {
      try {
        const body = snapshot.id === null ? await createEssay(snapshot) : await updateEssay(snapshot.id, snapshot);

        // Only update the draft if the same essay is still open
        if (docKeyRef.current === openedKey) {
          if (snapshot.id === null) setDraft((cur) => ({ ...cur, id: body.id }));
          setSavedPrint(fingerprint({ ...snapshot, id: body.id }));
        }
        setError("");
        onSavedRef.current?.(body);
        return true;
      } catch (err) {
        setError(err.message);
        return false;
      } finally {
        inFlight.current = null;
        setSaving(false);
      }
    })();

    inFlight.current = job;
    return job;
  }, []);

  // Autosave: wait for a pause in typing, then save
  useEffect(() => {
    if (!dirty || !hasTitle || saving) return;
    const timer = setTimeout(save, error ? RETRY_DELAY : AUTOSAVE_DELAY);
    return () => clearTimeout(timer);
  }, [draft, dirty, hasTitle, saving, error, save]);

  // Try again as soon as the internet connection comes back
  useEffect(() => {
    const retry = () => {
      if (fingerprint(draftRef.current) !== savedPrint) save();
    };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [save, savedPrint]);

  // Warn before closing the tab with unsaved work
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Before switching essays: save, or ask before throwing changes away.
  // Resolves to true when it's safe to switch.
  const settle = useCallback(async () => {
    const current = draftRef.current;
    if (fingerprint(current) === savedPrint) return true;

    if (current.title.trim()) {
      if (inFlight.current) await inFlight.current;
      if (fingerprint(draftRef.current) === savedPrint) return true;
      if (await save()) return true;
      return window.confirm("This essay couldn't be saved. Leave it anyway and lose the latest changes?");
    }

    if (!current.content.trim()) return true;
    return window.confirm("This essay has no title, so it hasn't been saved. Discard it?");
  }, [save, savedPrint]);

  function load(essay) {
    const next = {
      id: essay.id,
      title: essay.title,
      themes: essay.themes || [],
      content: essay.content || "",
      html: essay.html || "",
      page_numbers: essay.page_numbers || null,
    };
    setDraft(next);
    setSavedPrint(fingerprint(next));
    setError("");
    setDocKey((k) => k + 1);
  }

  // The editor tidies up the HTML when it opens an essay. Count that as already saved.
  function editorLoaded({ html, text }) {
    const next = { ...draftRef.current, html, content: text };
    const wasClean = fingerprint(draftRef.current) === savedPrint;
    setDraft(next);
    if (wasClean) setSavedPrint(fingerprint(next));
  }

  function editorChanged({ html, text }) {
    setDraft((cur) => ({ ...cur, html, content: text }));
  }

  const update = (fields) => setDraft((cur) => ({ ...cur, ...fields }));

  return { draft, docKey, status, error, dirty, save, settle, load, update, editorLoaded, editorChanged };
}
