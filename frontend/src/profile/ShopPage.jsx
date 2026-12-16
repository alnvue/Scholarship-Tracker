import { useEffect, useState } from "react";
import { Icon, PageHead } from "../Parts.jsx";
import { checkReminders } from "../insights/api.js";
import { buyItem, chooseLook, getShop } from "./api.js";
import Avatar from "./Avatar.jsx";
import Banner from "./Banners.jsx";
import Coins from "./Coins.jsx";

const SECTIONS = [
  { kind: "banner", title: "Banners" },
  { kind: "border", title: "Picture borders" },
];

export default function ShopPage({ profile, onProfile, onNavigate }) {
  const [shop, setShop] = useState(null);
  const [trying, setTrying] = useState({}); // { banner: id, border: id } while previewing
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    checkReminders()
      .catch(() => {})
      .then(getShop)
      .then(setShop)
      .catch((err) => setMessage({ tone: "danger", text: err.message }));
  }, []);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setMessage({ tone: "danger", text: err.message });
    }
    setBusy(false);
  }

  const stopTrying = (kind) => setTrying((t) => ({ ...t, [kind]: undefined }));

  const wear = (item, on) =>
    run(async () => {
      onProfile(await chooseLook({ [item.kind]: on ? item.id : null }));
      stopTrying(item.kind);
      setMessage(null);
    });

  const buy = (item) =>
    run(async () => {
      if (!window.confirm(`Buy ${item.name} for ${item.price} coins?`)) return;
      setShop(await buyItem(item.id));
      onProfile(await chooseLook({ [item.kind]: item.id }));
      stopTrying(item.kind);
      setMessage({ tone: "ok", text: `${item.name} is yours, and you're wearing it now.` });
    });

  const banner = trying.banner ?? profile?.banner;
  const border = trying.border ?? profile?.border;
  const previewing = trying.banner || trying.border;

  return (
    <>
      <PageHead title="Shop" sub="Dress up your profile with the coins you earn from achievements.">
        {shop && <Coins amount={shop.coins} large />}
        <button className="btn" onClick={() => onNavigate("profile")}>
          <Icon name="left" size={16} /> Back to profile
        </button>
        <button className="btn" onClick={() => onNavigate("achievements")}>
          <Icon name="trophy" size={16} /> Earn more
        </button>
      </PageHead>

      {message && (
        <div className={`banner t-${message.tone}`} role="status">
          {message.text}
        </div>
      )}

      <section className="card pf-hero shop-preview" aria-label="Preview">
        <Banner id={banner} />
        <div className="pf-hero-body">
          <Avatar profile={profile} size={88} border={border || null} />
          <div className="pf-who">
            <h2>{profile?.name || "Your profile"}</h2>
            <p className="row-sub">{previewing ? "Trying it on. Nothing is bought yet." : "This is how you look now."}</p>
          </div>
          {previewing && (
            <button className="btn btn-sm" onClick={() => setTrying({})}>
              Stop trying on
            </button>
          )}
        </div>
      </section>

      {shop &&
        SECTIONS.map(({ kind, title }) => (
          <section key={kind}>
            <h2 className="shop-title">{title}</h2>
            <div className={`shop-grid for-${kind}`}>
              {shop.items
                .filter((item) => item.kind === kind)
                .map((item) => {
                  const worn = profile?.[kind] === item.id;
                  const short = item.price - shop.coins;
                  return (
                    <article key={item.id} className={`card shop-item${worn ? " worn" : ""}`}>
                      <button type="button" className="shop-art" onClick={() => setTrying((t) => ({ ...t, [kind]: item.id }))} title={`Try on ${item.name}`} aria-label={`Try on ${item.name}`}>
                        {kind === "banner" ? <Banner id={item.id} /> : <Avatar profile={profile} size={76} border={item.id} />}
                      </button>
                      <div className="shop-info">
                        <h3>{item.name}</h3>
                        {item.owned ? <span className="row-sub">{worn ? "Wearing" : "Owned"}</span> : <Coins amount={item.price} />}
                      </div>
                      {item.owned ? (
                        <button className="btn btn-sm" disabled={busy} onClick={() => wear(item, !worn)}>
                          {worn ? "Take off" : "Wear"}
                        </button>
                      ) : (
                        <button className="btn btn-sm btn-primary" disabled={busy || short > 0} onClick={() => buy(item)}>
                          {short > 0 ? `${short} more coins` : "Buy"}
                        </button>
                      )}
                    </article>
                  );
                })}
            </div>
          </section>
        ))}
    </>
  );
}
