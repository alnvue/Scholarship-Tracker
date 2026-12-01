import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Icon, PageHead, EmptyState } from "../Parts.jsx";
import { windowStatus, formatDate, money } from "../scholarshipUtils.js";
import FilterBar from "./FilterBar.jsx";
import ScholarshipForm from "./ScholarshipForm.jsx";
import { EMPTY_FILTERS, matches, sortItems } from "./filters.js";
import { createListing, updateListing, deleteListing, setResearched, saveListingToTracker } from "./api.js";

function VerifiedBadge({ listing }) {
  return listing.verified ? (
    <span className="badge t-ok" title="Someone confirmed these details on the official page on this date">
      <Icon name="shield" size={12} /> Checked {formatDate(listing.verified_at)}
    </span>
  ) : (
    <span className="badge t-warn" title="Confirm the details on the official page before applying">
      Not verified
    </span>
  );
}

function Tags({ listing }) {
  const tags = [listing.majors, listing.location, listing.education_level, listing.award_type].filter(Boolean);
  if (!tags.length) return null;
  return (
    <div className="db-tags">
      {tags.map((t) => (
        <span key={t} className="db-tag">
          {t}
        </span>
      ))}
    </div>
  );
}

function Row({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="dt-info">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function ListingDetails({ listing: l, onClose, onSave, onOpenTracker, onEdit, onToggleResearched }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const docs = (l.required_documents || "").split(/\n|;/).map((d) => d.trim()).filter(Boolean);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal dt-modal" role="dialog" aria-modal="true" aria-label={`${l.name} details`}>
        <div className="dt-head">
          <div>
            <h2 className="dt-title">{l.name}</h2>
            <div className="row-sub">{l.sponsor || "Sponsor not listed"}</div>
          </div>
          <button type="button" className="btn btn-sm icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="db-verify">
          <VerifiedBadge listing={l} />
          <span className="row-sub">
            {l.verified
              ? "Details were checked on the official page on that date. Things can change, so check again before you apply."
              : "Nobody has confirmed these details on the official page yet. Check them before you apply."}
          </span>
        </div>

        <div className="dt-grid">
          <Row label="Award">{l.amount != null ? money(l.amount) : "Not listed"}</Row>
          <Row label="Award type">{l.award_type}</Row>
          <Row label="Deadline">{l.deadline ? formatDate(l.deadline) : "Not listed"}</Row>
          <Row label="Application opens">{l.open_date && formatDate(l.open_date)}</Row>
          <Row label="Winner announced">{l.winner_date && formatDate(l.winner_date)}</Row>
          <Row label="Major / field">{l.majors}</Row>
          <Row label="Location">{l.location}</Row>
          <Row label="Education level">{l.education_level}</Row>
          <Row label="Minimum GPA">{l.min_gpa}</Row>
          <Row label="Citizenship / residency">{l.citizenship}</Row>
        </div>

        <Row label="Description">{l.description}</Row>
        <Row label="Eligibility">{l.eligibility}</Row>
        {docs.length > 0 && (
          <Row label="Required documents">
            <ul className="db-docs">
              {docs.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </Row>
        )}
        <Row label="Source">{l.source}</Row>

        <div className="dt-actions">
          {l.url && (
            <a className="btn btn-sm" href={l.url} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={14} /> Official application page
            </a>
          )}
          {l.tracker_id ? (
            <button className="btn btn-sm" onClick={() => onOpenTracker(l.tracker_id)}>
              <Icon name="check" size={14} /> In your tracker: open it
            </button>
          ) : (
            <button className="btn btn-sm btn-primary" onClick={onSave}>
              <Icon name="bookmark" size={14} /> Save to my tracker
            </button>
          )}
          <button className="btn btn-sm" onClick={onToggleResearched}>
            {l.researched ? "Mark not researched" : "Mark researched"}
          </button>
          <button className="btn btn-sm" onClick={onEdit}>
            Edit listing
          </button>
        </div>
      </div>
    </div>
  );
}

// The Scholarship Database: browse, search, and save listings to your tracker
export default function DatabasePage({ listings, offline, reload, reloadTracker, initialQuery, focusId, onFocusDone, onOpenTracker }) {
  const [filters, setFilters] = useState(() => ({ ...EMPTY_FILTERS, q: initialQuery || "" }));
  const [sortBy, setSortBy] = useState("deadline");
  const [formFor, setFormFor] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [message, setMessage] = useState(null); // { tone, text, trackerId }

  useEffect(() => {
    if (initialQuery) setFilters({ ...EMPTY_FILTERS, q: initialQuery });
  }, [initialQuery]);

  useEffect(() => {
    if (focusId != null) {
      setDetailsId(focusId);
      onFocusDone?.();
    }
  }, [focusId, onFocusDone]);

  const deferredFilters = useDeferredValue(filters);
  const visible = useMemo(
    () => sortItems(listings.filter((l) => matches(l, deferredFilters)), sortBy),
    [listings, deferredFilters, sortBy],
  );
  const details = detailsId != null && listings.find((l) => l.id === detailsId);

  async function saveForm(data) {
    if (formFor === "add") await createListing(data);
    else await updateListing(formFor.id, data);
    setFormFor(null);
    reload();
  }

  async function saveToTracker(listing) {
    try {
      const result = await saveListingToTracker(listing.id);
      setMessage({ tone: "ok", text: `Saved "${listing.name}" to My Scholarships with a starter checklist.`, trackerId: result.tracker_id });
      reloadTracker();
    } catch (err) {
      setMessage({ tone: err.status === 409 ? "warn" : "danger", text: err.message, trackerId: err.body?.tracker_id });
    }
    reload();
  }

  async function toggleResearched(listing) {
    try {
      await setResearched(listing.id, !listing.researched);
    } catch (err) {
      setMessage({ tone: "danger", text: err.message });
    }
    reload();
  }

  async function remove(listing) {
    if (!window.confirm(`Remove "${listing.name}" from the database? Copies in your tracker stay.`)) return;
    try {
      await deleteListing(listing.id);
      setDetailsId(null);
    } catch (err) {
      setMessage({ tone: "danger", text: err.message });
    }
    reload();
  }

  return (
    <>
      <PageHead title="Scholarship Database" sub="Scholarships you've found, in one searchable place. Save any of them to your tracker.">
        <button className="btn btn-primary" onClick={() => setFormFor("add")}>
          <Icon name="plus" size={16} /> Add listing
        </button>
      </PageHead>

      {offline && <div className="banner t-danger">Can't reach Flask. Start it with: python app.py</div>}
      {message && (
        <div className={`banner t-${message.tone} db-message`}>
          <span>{message.text}</span>
          {message.trackerId && (
            <button className="btn btn-sm" onClick={() => onOpenTracker(message.trackerId)}>
              Open in My Scholarships
            </button>
          )}
          <button className="btn btn-sm icon-btn" onClick={() => setMessage(null)} aria-label="Dismiss">
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      {listings.length > 0 && (
        <>
          <FilterBar
            scope="catalog"
            items={listings}
            filters={filters}
            setFilters={setFilters}
            sortBy={sortBy}
            setSortBy={setSortBy}
            placeholder="Search name, sponsor, major, location, keywords…"
          />
          <p className="muted-text">
            Showing {visible.length} of {listings.length} · {listings.filter((l) => l.verified).length} checked on the official page
          </p>
        </>
      )}

      {listings.length === 0 && !offline && (
        <div className="card">
          <EmptyState
            icon="database"
            title="The database is empty"
            text="Add scholarships you find from official sources, like a sponsor's website or your school's scholarship office. Each one keeps its official link and where it came from, so you can always check it."
          >
            <button className="btn btn-primary" onClick={() => setFormFor("add")}>
              Add the first listing
            </button>
          </EmptyState>
        </div>
      )}

      {listings.length > 0 && visible.length === 0 && (
        <div className="card">
          <EmptyState icon="search" title="No listings match" text="Try removing a filter or searching for a different word.">
            <button className="btn" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear all filters
            </button>
          </EmptyState>
        </div>
      )}

      <div className="cards">
        {visible.map((l) => {
          const w = l.deadline ? windowStatus(l) : { label: "No deadline listed", tone: "muted" };
          return (
            <article className="card s-card" key={l.id}>
              <div className="s-top">
                <div>
                  <h3 className="s-title">{l.name}</h3>
                  <div className="s-sub">{l.sponsor || "Sponsor not listed"}</div>
                </div>
                <span className={`badge t-${w.tone}`}>{w.label}</span>
              </div>

              <div className="db-flags">
                <VerifiedBadge listing={l} />
                {l.tracker_id && <span className="badge t-info">In my tracker</span>}
              </div>

              {l.description && <p className="s-desc">{l.description}</p>}
              <Tags listing={l} />

              <div className="s-meta">
                <div>
                  <span>Award</span>
                  <strong>{l.amount != null ? money(l.amount) : "Not listed"}</strong>
                </div>
                <div>
                  <span>Deadline</span>
                  <strong>{l.deadline ? formatDate(l.deadline) : "Not listed"}</strong>
                </div>
              </div>

              <div className="s-foot">
                <button className="btn btn-sm" onClick={() => setDetailsId(l.id)}>
                  Details
                </button>
                {l.tracker_id ? (
                  <button className="btn btn-sm" onClick={() => onOpenTracker(l.tracker_id)}>
                    <Icon name="check" size={14} /> Open in tracker
                  </button>
                ) : (
                  <button className="btn btn-sm btn-primary" onClick={() => saveToTracker(l)}>
                    <Icon name="bookmark" size={14} /> Save to tracker
                  </button>
                )}
                {!l.tracker_id && (
                  <button className="btn btn-sm" onClick={() => toggleResearched(l)} aria-pressed={l.researched}>
                    {l.researched ? <><Icon name="check" size={14} /> Researched</> : "Mark researched"}
                  </button>
                )}
                {l.url && (
                  <a className="btn btn-sm" href={l.url} target="_blank" rel="noopener noreferrer">
                    Official page
                  </a>
                )}
                <button className="btn btn-sm" onClick={() => setFormFor(l)}>
                  Edit
                </button>
                <button className="btn btn-sm btn-danger" onClick={() => remove(l)}>
                  Remove
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {details && (
        <ListingDetails
          listing={details}
          onClose={() => setDetailsId(null)}
          onSave={() => saveToTracker(details)}
          onOpenTracker={onOpenTracker}
          onToggleResearched={() => toggleResearched(details)}
          onEdit={() => {
            setFormFor(details);
            setDetailsId(null);
          }}
        />
      )}

      {formFor !== null && <ScholarshipForm scope="catalog" item={formFor === "add" ? null : formFor} onSave={saveForm} onClose={() => setFormFor(null)} />}
    </>
  );
}
