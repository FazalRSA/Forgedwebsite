import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Volume2, VolumeX, X } from 'lucide-react';
import type { BrandWheelItem } from '../../data/catalogue';
import { CAR_BRANDS, type CarBrand } from '../../data/carBrands';
import { seriesFacts, seriesPath, sixnineSeriesOfWheel, type SixnineSeries } from '../../data/sixnineSeries';
import { Link } from '../../utils/router';
import { showcasePicture } from '../../utils/sixnineShowcase';
import { ContactCta, CTA_PRIMARY_CLASS, CTA_SECONDARY_CLASS } from './ContactCta';
import { EYEBROW_CLASS } from './sectionStyles';
import { seriesSummary } from './SixnineSeriesTile';
import './brandRevolver.css';

const WRAP = 'max-w-7xl mx-auto px-4 sm:px-6 md:px-10';
const H2 = 'mt-2 text-3xl sm:text-4xl font-light tracking-[-0.03em] leading-tight text-white';

type Chamber = { series: SixnineSeries; image?: string; inStock: boolean };

const accentStyle = (brand: CarBrand) => ({ ['--brv-accent' as string]: brand.accent }) as React.CSSProperties;

/* ---------- the click of a chamber turning: a short burst of filtered noise, off until asked for ---------- */
let audio: AudioContext | null = null;
function playClick(strength: number) {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio = audio ?? new Ctx();
    const length = Math.floor(audio.sampleRate * 0.035);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 6);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const band = audio.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2600;
    band.Q.value = 3;
    const gain = audio.createGain();
    gain.gain.value = 0.3 * strength;
    source.connect(band).connect(gain).connect(audio.destination);
    source.start();
  } catch {
    // Sound is decoration; a browser that refuses it just stays quiet.
  }
}

/**
 * The selector a make opens: the Sixnine series as chambers of a revolver cylinder, the chosen one at
 * twelve o'clock under the pin. Drag it round (with a flick), scroll, use the arrow keys or 1 to 9, or tap a
 * chamber. The cylinder springs onto each chamber with a little overshoot, like a cylinder clicking home.
 */
const RevolverDialog: React.FC<{ brand: CarBrand | null; chambers: Chamber[]; onClose: () => void }> = ({
  brand,
  chambers,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cylRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const chamberRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [sound, setSound] = useState(false);
  // A render that fails to load (removed or renamed) shows the series name instead.
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set());
  const soundRef = useRef(false);
  soundRef.current = sound;

  const n = chambers.length;
  const step = 360 / Math.max(n, 1);
  const motion = useRef({ rot: 0, vel: 0, target: 0, raf: 0, dragging: false, entrance: false, last: -1 });

  const indexOf = useCallback((rot: number) => (((Math.round(-rot / step) % n) + n) % n), [n, step]);

  const draw = useCallback(() => {
    const m = motion.current;
    const radius = 30; // % of the cylinder, centre to chamber centre
    chamberRefs.current.forEach((el, i) => {
      if (!el) return;
      const deg = i * step + m.rot;
      const rad = (deg * Math.PI) / 180;
      const off = Math.abs(((((deg % 360) + 540) % 360) - 180)); // 0 at twelve o'clock
      const near = Math.max(0, 1 - off / step);
      const x = (Math.sin(rad) * radius * 100) / 28;
      const y = (-Math.cos(rad) * radius * 100) / 28;
      el.style.transform = `translate(${x}%, ${y}%) scale(${0.82 + near * 0.26})`;
      el.style.zIndex = near > 0.5 ? '4' : '2';
    });
    if (bodyRef.current) bodyRef.current.style.transform = `rotate(${m.rot}deg)`;
    const idx = indexOf(m.rot);
    if (idx !== m.last) {
      if (m.last !== -1) {
        if (soundRef.current) playClick(Math.min(1, 0.4 + Math.abs(m.vel) / 20));
        const pin = pinRef.current;
        if (pin) {
          pin.dataset.kick = 'false';
          void pin.offsetWidth;
          pin.dataset.kick = 'true';
        }
      }
      m.last = idx;
      setActive(idx);
    }
  }, [indexOf, step]);

  const run = useCallback(() => {
    const m = motion.current;
    if (m.raf) return;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(32, now - prev) / 16.67;
      prev = now;
      if (!m.dragging) {
        const k = m.entrance ? 0.018 : 0.09;
        const damp = m.entrance ? 0.9 : 0.78;
        m.vel += (m.target - m.rot) * k * dt;
        m.vel *= Math.pow(damp, dt);
        m.rot += m.vel * dt;
        if (Math.abs(m.target - m.rot) < step * 0.5) m.entrance = false;
        if (Math.abs(m.target - m.rot) < 0.02 && Math.abs(m.vel) < 0.02) {
          m.rot = m.target;
          draw();
          m.raf = 0;
          return;
        }
      }
      draw();
      m.raf = requestAnimationFrame(tick);
    };
    m.raf = requestAnimationFrame(tick);
  }, [draw, step]);

  const turn = useCallback((dir: number) => {
    motion.current.target -= dir * step;
    run();
  }, [run, step]);

  const goTo = useCallback((i: number) => {
    const m = motion.current;
    let d = i - indexOf(m.target);
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    m.target -= d * step;
    run();
  }, [indexOf, n, run, step]);

  // Open and close with the make; the cylinder spins in and settles on the first chamber.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const m = motion.current;
    if (brand) {
      if (!dialog.open) dialog.showModal();
      document.documentElement.style.overflow = 'hidden';
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      m.last = -1;
      m.vel = 0;
      m.target = 0;
      m.rot = reduce ? 0 : -360 * 1.6;
      m.entrance = !reduce;
      draw();
      run();
    } else if (dialog.open) {
      dialog.close();
    }
    return () => {
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      document.documentElement.style.overflow = '';
    };
  }, [brand, draw, run]);

  // Drag round the centre, as on a game's weapon wheel; a flick carries on and snaps to a chamber.
  const drag = useRef({ lastAngle: 0, lastTime: 0, angVel: 0, moved: 0 });
  const angleOf = (e: React.PointerEvent) => {
    const r = cylRef.current!.getBoundingClientRect();
    return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
  };
  const onPointerDown = (e: React.PointerEvent) => {
    motion.current.dragging = true;
    motion.current.entrance = false;
    drag.current = { lastAngle: angleOf(e), lastTime: performance.now(), angVel: 0, moved: 0 };
    cylRef.current?.setPointerCapture(e.pointerId);
    run();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!motion.current.dragging) return;
    const a = angleOf(e);
    let d = a - drag.current.lastAngle;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    const now = performance.now();
    drag.current.angVel = (d / Math.max(1, now - drag.current.lastTime)) * 16.67;
    drag.current.lastTime = now;
    drag.current.lastAngle = a;
    drag.current.moved += Math.abs(d);
    motion.current.rot += d;
    motion.current.vel = drag.current.angVel;
  };
  const onPointerUp = () => {
    const m = motion.current;
    if (!m.dragging) return;
    m.dragging = false;
    m.target = Math.round((m.rot + drag.current.angVel * 6) / step) * step;
    run();
  };

  // Scroll turns one chamber at a time; the listener is not passive so the page behind does not scroll.
  useEffect(() => {
    const el = cylRef.current;
    if (!el) return;
    let lock = 0;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - lock < 140) return;
      lock = now;
      turn((e.deltaY || e.deltaX) > 0 ? 1 : -1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [turn, brand]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      turn(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      turn(-1);
    } else {
      const digit = Number.parseInt(e.key, 10);
      if (digit >= 1 && digit <= Math.min(n, 9)) goTo(digit - 1);
    }
  };

  const chosen = chambers[active];
  const facts = chosen ? seriesFacts(chosen.series) : null;

  return (
    <dialog
      ref={dialogRef}
      className="brv-dialog"
      style={brand ? accentStyle(brand) : undefined}
      aria-labelledby="brv-title"
      onClose={onClose}
      onCancel={onClose}
      onKeyDown={onKeyDown}
    >
      {brand && chosen && (
        <div
          className="brv-stage"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="absolute right-4 top-4 z-10 flex gap-2 sm:right-6 sm:top-6">
            <button
              type="button"
              onClick={() => setSound((on) => !on)}
              aria-pressed={sound}
              aria-label={sound ? 'Turn the click sound off' : 'Turn the click sound on'}
              className="press glass flex h-11 w-11 items-center justify-center rounded-full border-white/[0.18] text-neutral-300 hover:text-white"
            >
              {sound ? <Volume2 aria-hidden="true" className="h-5 w-5" /> : <VolumeX aria-hidden="true" className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="press glass flex h-11 w-11 items-center justify-center rounded-full border-white/[0.18] text-white"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          <div
            ref={cylRef}
            className="brv-cyl"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            role="group"
            aria-roledescription="wheel selector"
            aria-label={`Sixnine series for ${brand.name}. Use the arrow keys to turn it.`}
          >
            <div ref={pinRef} className="brv-pin" aria-hidden="true" />
            <div ref={bodyRef} className="brv-body" aria-hidden="true">
              {chambers.map((c, i) => (
                <span key={c.series.code} className="brv-flute" style={{ ['--a' as string]: `${i * step + step / 2}deg` }} />
              ))}
            </div>
            {chambers.map((c, i) => (
              <button
                key={c.series.code}
                ref={(el) => {
                  chamberRefs.current[i] = el;
                }}
                type="button"
                className="brv-chamber"
                data-active={i === active}
                aria-label={`${c.series.code}${i === active ? ', selected' : ''}`}
                tabIndex={-1}
                onClick={() => {
                  if (drag.current.moved < 6) goTo(i);
                }}
              >
                <span className="brv-ring" aria-hidden="true" />
                {c.image && !broken.has(c.series.code) ? (
                  <img
                    src={c.image}
                    alt=""
                    width={300}
                    height={300}
                    decoding="async"
                    draggable={false}
                    onError={() => setBroken((prev) => new Set(prev).add(c.series.code))}
                  />
                ) : (
                  <span className="brv-chamber-name">{c.series.code}</span>
                )}
              </button>
            ))}
            <div className="brv-hub" aria-hidden="true">
              {brand.logo ? <img src={brand.logo} alt="" /> : <span>{brand.name}</span>}
            </div>
          </div>

          <div className="brv-info" aria-live="polite">
            <span className={`${EYEBROW_CLASS} brv-center-sm flex items-center gap-3`}>
              {brand.logo && <img src={brand.logo} alt="" className="h-5 w-auto" />}
              Forged for {brand.name}
            </span>
            <h3 id="brv-title" key={`t-${chosen.series.code}`} className="brv-title brv-swap">
              {chosen.series.code}
            </h3>
            <div key={`b-${chosen.series.code}`} className="brv-swap brv-center-sm flex flex-wrap items-center gap-2">
              {chosen.inStock && (
                <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#111111]">
                  In stock
                </span>
              )}
              <span className="text-[15px] text-neutral-300">{seriesSummary(chosen.series)}</span>
            </div>
            {facts && facts.boltPatterns.length > 0 && (
              <p key={`p-${chosen.series.code}`} className="brv-swap mt-3 text-sm text-neutral-400">
                Bolt patterns: {facts.boltPatterns.join(', ')}
              </p>
            )}
            <p className="mt-4 text-neutral-300">
              Tell us your {brand.name} and we confirm the size, bolt pattern and offset before you order.
            </p>
            <div className="brv-center-sm mt-6 flex flex-wrap gap-3">
              <Link to={seriesPath(chosen.series)} onClick={onClose} className={CTA_PRIMARY_CLASS}>
                View {chosen.series.code}
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <ContactCta
                message={`Hi, I'd like to ask about the Sixnine ${chosen.series.code} for my ${brand.name}.`}
                enquirySubject={`Sixnine ${chosen.series.code} for ${brand.name}`}
                label="Ask about fitment"
                fallbackLabel="Ask about fitment"
                onActivate={onClose}
                className={CTA_SECONDARY_CLASS}
              />
            </div>
            <div className="brv-center-sm mt-8 flex items-center gap-4 text-xs tracking-[0.12em] text-neutral-500">
              <button
                type="button"
                onClick={() => turn(-1)}
                aria-label="Previous series"
                className="press glass flex h-11 w-11 items-center justify-center rounded-full border-white/[0.18] text-white"
              >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              </button>
              <div className="brv-dots" aria-hidden="true">
                {chambers.map((c, i) => (
                  <span key={c.series.code} data-on={i === active} />
                ))}
              </div>
              <button
                type="button"
                onClick={() => turn(1)}
                aria-label="Next series"
                className="press glass flex h-11 w-11 items-center justify-center rounded-full border-white/[0.18] text-white"
              >
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
              <span className="tabular-nums">
                {String(active + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </span>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
};

/**
 * "Forged wheels also for": the car makes as bento tiles at the foot of each Sixnine series page.
 * A tile opens the revolver selector with the other Sixnine series in its chambers.
 */
export const ForgedForBrands: React.FC<{ series: readonly SixnineSeries[]; wheels: BrandWheelItem[] }> = ({
  series,
  wheels,
}) => {
  const [open, setOpen] = useState<CarBrand | null>(null);
  const chambers = useMemo<Chamber[]>(
    () =>
      series.map((s) => ({
        series: s,
        image: showcasePicture(s, wheels)?.src,
        inStock: wheels.some((wheel) => sixnineSeriesOfWheel(wheel)?.code === s.code),
      })),
    [series, wheels]
  );
  const close = useCallback(() => setOpen(null), []);

  return (
    <section aria-labelledby="forged-for-heading" className="border-t border-[#26262E] bg-[#141418]">
      <div className={`${WRAP} py-12 sm:py-16`}>
        <span className={EYEBROW_CLASS}>Sixnine range</span>
        <h2 id="forged-for-heading" className={H2}>
          Forged wheels also for
        </h2>
        <p className="mt-3 max-w-2xl text-neutral-300">Pick your car to turn through the other Sixnine series.</p>

        <ul className="brv-bento mt-8">
          {CAR_BRANDS.map((brand) => (
            <li key={brand.id} className="brv-tile" data-shape={brand.shape} data-logo={Boolean(brand.logo)} style={accentStyle(brand)}>
              <button
                type="button"
                className="absolute inset-0 h-full w-full cursor-pointer rounded-[28px] focus-visible:outline-none"
                aria-label={`Forged wheels for ${brand.name}: open the series selector`}
                aria-haspopup="dialog"
                onClick={() => setOpen(brand)}
              >
                <span className="brv-peek" aria-hidden="true">
                  {chambers.map(
                    (c, i) =>
                      c.image && (
                        <img
                          key={c.series.code}
                          src={c.image}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                          style={{
                            ['--a' as string]: `${(i * 360) / chambers.length}deg`,
                            ['--r' as string]: brand.shape === 'wide' ? '82px' : '110px',
                          }}
                        />
                      )
                  )}
                </span>
                {brand.logo ? (
                  <img
                    className="brv-logo"
                    src={brand.logo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="brv-wordmark" aria-hidden="true">
                    {brand.name}
                  </span>
                )}
                <span className="brv-name">{brand.name}</span>
                <span className="brv-arrow" aria-hidden="true">
                  <ArrowRight className="h-5 w-5" />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-xs text-neutral-500">
          Makes and logos show which cars we make wheels for. FORGED is not affiliated with these manufacturers.
        </p>
      </div>

      <RevolverDialog brand={open} chambers={chambers} onClose={close} />
    </section>
  );
};
