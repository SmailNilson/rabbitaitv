'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import s from '@/components/fourklive/fourklive.module.css';
import {
  ApiError,
  buyApi,
  isValidCode,
  normalizeCode,
  prettyCode,
  whatsappFor,
  type BuyInfo,
  type License,
  type Plan,
  type Price,
} from '@/lib/fourklive/api';
import { fmtDate, licenseLabel, useLang, type Strings } from '@/lib/fourklive/i18n';

/* ──────────────────────────────────────────────────────────────────────────
   /buy — pay for a TV's 4Klive license from the phone.

   The TV's lock screen shows a QR to /buy?code=XXXXXXXX. The buyer picks a plan
   and pays on Stripe's hosted page; Stripe sends them back here with &paid=1 while
   its webhook grants the license to that TV. This page then polls until the license
   shows up, and the TV (which re-checks every 30 s on its lock screen) unlocks on
   its own. The code alone is enough: it never reveals or changes the playlists.
   ────────────────────────────────────────────────────────────────────────── */

const PENDING_KEY = '4klive-buy-pending';
const POLL_MS = 3000;
const POLL_TRIES = 60; // ~3 minutes, then "taking longer than usual"

type Status = { msg: string; kind: 'error' | 'pending' | 'success' } | null;
type Phase = 'pick' | 'confirming' | 'done' | 'slow';

/** What was being bought when the page left for Stripe: tells when the webhook has landed. */
interface Pending {
  code: string;
  plan: Plan;
  before: License | null;
}

function readPending(code: string): Pending | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    const v = raw ? (JSON.parse(raw) as Pending) : null;
    return v && v.code === code ? v : null;
  } catch {
    return null;
  }
}

function writePending(v: Pending | null): void {
  try {
    if (v) sessionStorage.setItem(PENDING_KEY, JSON.stringify(v));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* private mode — the return page then accepts any paid license */
  }
}

/** Has the license that was bought reached the TV? Without a record, any paid license counts. */
function granted(lic: License | null, p: Pending | null): boolean {
  if (!lic || lic.status !== 'active') return false;
  if (!p) return lic.plan === 'lifetime' || lic.plan === 'yearly';
  if (p.plan === 'lifetime') return lic.plan === 'lifetime';
  if (lic.plan !== 'yearly') return false;
  // A renewal stacks a year on the current one: wait for the later end date.
  return p.before?.plan === 'yearly' ? (lic.expiresAt ?? 0) > (p.before.expiresAt ?? 0) : true;
}

/** Keeps `?api=` (dev backend) and swaps the code; drops `paid`. */
function setUrlCode(code: string | null): void {
  const params = new URLSearchParams(window.location.search);
  if (code) params.set('code', code);
  else params.delete('code');
  params.delete('paid');
  const q = params.toString();
  window.history.replaceState(null, '', window.location.pathname + (q ? `?${q}` : ''));
}

function money(t: Strings, p: Price): string {
  try {
    return new Intl.NumberFormat(t.locale, { style: 'currency', currency: p.currency.toUpperCase() }).format(p.amount / 100);
  } catch {
    return `${(p.amount / 100).toFixed(2)} ${p.currency.toUpperCase()}`;
  }
}

/** API error → a sentence for the buyer. */
function errorText(t: Strings, e: unknown): string {
  if (!(e instanceof ApiError) || e.status === 0) return t.common.network;
  if (e.code === 'bad_code') return t.buy.errFormat;
  if (e.status === 404) return t.buy.errUnknown;
  if (e.code === 'blocked') return t.buy.errBlocked;
  if (e.status === 429) return t.buy.errRateLimited;
  if (e.code === 'checkout_failed') return t.buy.errCheckout;
  return t.common.generic(e.status);
}

export default function BuyContent() {
  const { lang, t, setLang } = useLang();
  const b = t.buy;

  const [ready, setReady] = useState(false);
  const [code, setCode] = useState('');
  const [info, setInfo] = useState<BuyInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [paying, setPaying] = useState<Plan | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const [phase, setPhase] = useState<Phase>('pick');

  const load = useCallback(
    async (c: string) => {
      setLoading(true);
      try {
        setInfo(await buyApi.info(c));
        setStatus(null);
      } catch (e) {
        setInfo(null);
        setStatus({ msg: errorText(t, e), kind: 'error' });
      } finally {
        setLoading(false);
      }
    },
    [t],
  );

  // The TV's QR fills ?code=; Stripe's return adds &paid=1. A cancelled payment comes back without it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const c = normalizeCode(params.get('code') ?? '');
    setReady(true);
    if (!isValidCode(c)) return;
    setCode(prettyCode(c));
    if (params.get('paid') === '1') {
      setPhase('confirming');
      return;
    }
    writePending(null);
    void load(c);
    // Run once on mount; `load` only needs the strings for error text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back from Stripe with the Back button: the page may come from the bfcache, still "paying".
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setPaying(null);
      setStatus(null);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  // After paying: wait for the webhook's license to show up on the TV.
  useEffect(() => {
    if (phase !== 'confirming') return;
    const c = normalizeCode(code);
    if (!isValidCode(c)) return;
    const pending = readPending(c);
    let tries = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      tries += 1;
      try {
        const d = await buyApi.info(c);
        if (stopped) return;
        setInfo(d);
        if (granted(d.license, pending)) {
          writePending(null);
          setUrlCode(c);
          setPhase('done');
          return;
        }
      } catch {
        /* a network blip must not lose the success: keep polling */
      }
      if (stopped) return;
      if (tries >= POLL_TRIES) setPhase('slow');
      else timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [phase, code]);

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    const c = normalizeCode(code);
    if (!isValidCode(c)) return setStatus({ msg: b.errFormat, kind: 'error' });
    setUrlCode(c);
    setStatus({ msg: b.loading, kind: 'pending' });
    await load(c);
  }

  async function pay(plan: Plan) {
    if (!info) return;
    setPaying(plan);
    setStatus({ msg: b.redirecting, kind: 'pending' });
    try {
      const { url } = await buyApi.checkout(info.code, plan);
      if (!/^https:\/\//i.test(url)) throw new ApiError(502, 'checkout_failed', 'Unexpected checkout URL');
      writePending({ code: normalizeCode(info.code), plan, before: info.license });
      window.location.assign(url); // stays "paying" while the page leaves
    } catch (e) {
      setPaying(null);
      if (e instanceof ApiError && e.status === 503) {
        setInfo({ ...info, checkout: false }); // Stripe not configured: offer WhatsApp
        setStatus(null);
      } else if (e instanceof ApiError && e.code === 'already_licensed') {
        void load(info.code);
      } else {
        setStatus({ msg: errorText(t, e), kind: 'error' });
      }
    }
  }

  function otherTv() {
    setUrlCode(null);
    writePending(null);
    setInfo(null);
    setCode('');
    setStatus(null);
    setPaying(null);
    setPhase('pick');
  }

  const shownCode = info?.code ?? code;
  const whatsappHref = whatsappFor(t.activate.whatsappMessage(shownCode || '—'));

  const header = (
    <div className={s.top}>
      <div className={s.brand}><span className={s.brand4k}>4K</span>live</div>
      <button type="button" className={s.langBtn} onClick={() => { setStatus(null); setLang(lang === 'fr' ? 'en' : 'fr'); }}>{t.otherLanguage}</button>
    </div>
  );

  const statusBox = status && (
    <p className={`${s.status} ${status.kind === 'error' ? s.statusError : status.kind === 'success' ? s.statusSuccess : s.statusPending}`} role="status">
      {status.msg}
    </p>
  );

  const help = (
    <p className={s.help}>
      <a href={whatsappHref} target="_blank" rel="noopener noreferrer">{b.help}</a>
    </p>
  );

  const lic = info?.license ?? null;
  const badgeClass = !lic || lic.status === 'expired' ? s.badgeBad : lic.status === 'trial' ? s.badgeTrial : s.badgeOk;
  const tvCard = shownCode && (
    <div className={s.tv}>
      <div>
        <div className={s.tvCode}>{shownCode}</div>
        {info && <div className={s.meta}>{t.platform(info.platform)}</div>}
      </div>
      {info && <span className={`${s.badge} ${badgeClass}`}>{licenseLabel(t, lic)}</span>}
    </div>
  );

  /* ------------------------------ before mount ------------------------------ */
  if (!ready) {
    return (
      <div className={s.page}>
        <div className={s.card}>
          {header}
          <h1 className={s.h1}>{b.title}</h1>
          <p className={s.sub}>{b.loading}</p>
        </div>
      </div>
    );
  }

  /* ------------------------------ back from Stripe ------------------------------ */
  if (phase !== 'pick') {
    return (
      <div className={s.page}>
        <div className={s.card}>
          {header}
          <h1 className={s.h1}>{b.title}</h1>
          {tvCard}
          <div style={{ marginTop: '1rem' }}>
            {phase === 'confirming' && <p className={`${s.status} ${s.statusPending}`} role="status">{b.confirming}</p>}
            {phase === 'done' && <p className={`${s.status} ${s.statusSuccess}`} role="status">{b.done}</p>}
            {phase === 'slow' && (
              <>
                <p className={`${s.status} ${s.statusError}`} role="status">{b.slow(shownCode)}</p>
                <p style={{ margin: '0.9rem 0 0' }}>
                  <a className={`${s.btn} ${s.btnGold}`} href={whatsappHref} target="_blank" rel="noopener noreferrer">{b.whatsapp}</a>
                </p>
              </>
            )}
          </div>
          {phase !== 'slow' && help}
        </div>
      </div>
    );
  }

  /* ------------------------------ enter the TV code ------------------------------ */
  if (!info) {
    return (
      <div className={s.page}>
        <div className={s.card}>
          {header}
          <h1 className={s.h1}>{b.title}</h1>
          <p className={s.sub}>{b.sub}</p>
          <form className={s.form} onSubmit={submitCode} noValidate>
            <label className={s.field}>
              <span>{b.code}</span>
              <input className={`${s.input} ${s.mono}`} value={code} placeholder="XXXX-XXXX" maxLength={9}
                onChange={(e) => {
                  const c = normalizeCode(e.target.value).slice(0, 8);
                  setCode(c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);
                }}
                autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
              <small className={s.hint}>{b.codeHint}</small>
            </label>
            <button type="submit" className={s.btn} disabled={loading}>{loading ? b.loading : b.continue}</button>
            {statusBox}
          </form>
          {help}
        </div>
      </div>
    );
  }

  /* ------------------------------ pick a plan ------------------------------ */
  const lifetime = lic?.plan === 'lifetime' && lic.status === 'active';
  const plans: { plan: Plan; name: string; note: string; best: boolean }[] = [
    { plan: 'lifetime', name: b.lifetime, note: b.lifetimeNote, best: true },
    { plan: 'yearly', name: b.yearly, note: b.yearlyNote, best: false },
  ];

  return (
    <div className={s.page}>
      <div className={s.card}>
        {header}
        <h1 className={s.h1}>{b.title}</h1>
        <p className={s.sub}>{b.sub}</p>
        {tvCard}

        {lifetime ? (
          <p className={`${s.status} ${s.statusSuccess}`} style={{ marginTop: '1rem' }}>{b.alreadyLifetime}</p>
        ) : !info.checkout ? (
          <>
            <p className={s.sub} style={{ margin: '1.2rem 0 0.9rem' }}>{b.offline}</p>
            <a className={`${s.btn} ${s.btnGold}`} style={{ display: 'block' }} href={whatsappHref} target="_blank" rel="noopener noreferrer">{b.whatsapp}</a>
          </>
        ) : (
          <>
            {lic?.plan === 'yearly' && lic.status === 'active' && (
              <p className={s.meta} style={{ margin: '1rem 0 0' }}>{b.renewNote(fmtDate(t, lic.expiresAt))}</p>
            )}
            <div className={s.plans}>
              {plans.map((p) => (
                <div key={p.plan} className={`${s.plan} ${p.best ? s.planBest : ''}`}>
                  {p.best && <span className={s.ribbon}>{b.bestValue}</span>}
                  <div className={s.planHead}>
                    <span className={s.planName}>{p.name}</span>
                    <span className={s.planPrice}>{money(t, info.prices[p.plan])}</span>
                  </div>
                  <p className={s.planNote}>{p.note}</p>
                  <button type="button" className={`${s.btn} ${p.best ? s.btnGold : ''}`} disabled={paying !== null} onClick={() => void pay(p.plan)}>
                    {paying === p.plan ? b.redirecting : b.pay(money(t, info.prices[p.plan]))}
                  </button>
                </div>
              ))}
            </div>
            <p className={s.meta} style={{ margin: '0.9rem 0 0' }}>{b.secure}</p>
          </>
        )}

        {statusBox && <div style={{ marginTop: '1rem' }}>{statusBox}</div>}

        <div className={s.actions} style={{ marginTop: '1.2rem' }}>
          <button type="button" className={`${s.btn} ${s.btnGhost} ${s.btnSmall}`} onClick={otherTv}>{b.otherTv}</button>
        </div>
        {(lifetime || info.checkout) && help}
      </div>
    </div>
  );
}
