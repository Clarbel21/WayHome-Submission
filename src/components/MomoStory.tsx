import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Phone, PhoneOff } from "lucide-react";
import type { EmbeddedMessage } from "../connected/embedded";
import "../presentation/presentation.css";
import { disposeTheatreAudio, useTheatre } from "../presentation/theatre";
import { VoiceCompanion } from "../presentation/VoiceCompanion";
import { useStore } from "../store";
import { ResolveSOSButton } from "./ResolveSOSButton";
import { SOSButton } from "./SOSButton";
import {
  CALM,
  LOW_BATTERY,
  callFamily,
  incidentOpen,
  momoScenes,
  momoSnapshot,
  nextMomoScene,
  phoneCall,
  previousMomoScene,
  showMomoScene,
  stopMomoStory,
  useMomoStory,
} from "./momoStoryStore";
import "./momo-story.css";

/** Demo controls: one button per situation, with Back and Next. */
export function MomoStoryControls() {
  const { index, step, error } = useMomoStory();
  const sos = useStore((s) => incidentOpen(s));
  useEffect(() => {
    showMomoScene(CALM);
    return () => {
      stopMomoStory();
      disposeTheatreAudio();
    };
  }, []);
  const last =
    index === momoScenes.length - 1 &&
    step === momoScenes[index].steps.length - 1;
  return (
    <section
      className="momo-controls demo-stage-chips"
      aria-label="Demo controls"
    >
      <span className="demo-stage-label">Try a moment</span>
      <ol>
        {momoScenes.map((scene, i) => (
          <li key={scene.id}>
            <button
              type="button"
              className={`demo-chip ${i === index ? "active" : ""}`}
              aria-current={i === index ? "step" : undefined}
              disabled={sos}
              onClick={() => showMomoScene(i)}
            >
              <span className="momo-step" aria-hidden="true">
                {i + 1}
              </span>
              {scene.label}
              {i === index && scene.steps.length > 1 && (
                <small>
                  {step + 1}/{scene.steps.length}
                </small>
              )}
            </button>
          </li>
        ))}
      </ol>
      {error && <p role="alert">{error}</p>}
      {sos ? (
        <ResolveSOSButton />
      ) : (
        <div className="momo-nav">
          <button
            type="button"
            className="demo-chip"
            aria-label="Previous scene"
            disabled={index === CALM}
            onClick={previousMomoScene}
          >
            <ArrowLeft size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="demo-chip presenter-start"
            onClick={() => (last ? showMomoScene(CALM) : nextMomoScene())}
          >
            {last ? "Start again" : "Next"}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}
    </section>
  );
}

/** Same placeholder details as firmware/sd-card/wayhome/id-tag.txt. */
const ID_TAG = {
  name: "Mary Tan",
  note: "Dementia",
  contacts: [
    ["Sam (son)", "+86 138 0000 0001"],
    ["Lily (daughter)", "+86 139 0000 0002"],
  ],
};

function PhoneGlyph() {
  return <Phone fill="currentColor" strokeWidth={0} aria-hidden="true" />;
}

function IdTagPage() {
  return (
    <div className="mb-screen mb-tag">
      <small>MY NAME IS</small>
      <strong>{ID_TAG.name}</strong>
      <em>{ID_TAG.note}</em>
      <p>If I seem lost, please call:</p>
      {ID_TAG.contacts.map(([who, number]) => (
        <div key={number}>
          <span>{who}</span>
          <b>
            <PhoneGlyph /> {number}
          </b>
        </div>
      ))}
    </div>
  );
}

/** Heartbeat page. The number is simulated, as on the bracelet. */
function HeartPage() {
  const [bpm, setBpm] = useState(72);
  const call = useMomoStory((s) => (s.familyCall ? s.call : null));
  useEffect(() => {
    const timer = window.setInterval(
      () =>
        setBpm((n) =>
          Math.max(66, Math.min(78, n + Math.floor(Math.random() * 3) - 1)),
        ),
      2500,
    );
    return () => clearInterval(timer);
  }, []);
  if (call)
    return (
      <div className="mb-screen mb-call">
        <span className={call.status === "ringing" ? "is-ringing" : ""}>
          <PhoneGlyph />
        </span>
        <strong>
          {call.status === "ringing" ? "Calling family" : "Family answered"}
        </strong>
        <small>{call.status === "ringing" ? "Ringing..." : "Connected"}</small>
        <button type="button" onClick={() => phoneCall("hangup")}>
          End call
        </button>
      </div>
    );
  return (
    <div className="mb-screen mb-heart">
      <svg viewBox="0 0 410 502" aria-hidden="true">
        <path d="M56 260a149 149 0 0 1 298 0" stroke="#2a4334" />
        <path
          d="M56 260a149 149 0 0 1 298 0"
          stroke="#e8727a"
          pathLength={130}
          strokeDasharray={`${bpm} 200`}
        />
      </svg>
      <span className="mb-heart-word">
        <i style={{ animationDuration: `${60 / bpm}s` }} /> Heart
      </span>
      <strong>{bpm}</strong>
      <small>beats per minute</small>
      <button type="button" onClick={callFamily}>
        <PhoneGlyph /> Call family
      </button>
    </div>
  );
}

/** What she can press on Momo's page: answer Momo, or end the call. */
function MomoActions() {
  const asking = useMomoStory((s) => s.asking);
  const call = useTheatre((t) => t.call);
  const sos = useStore((s) => incidentOpen(s));
  if (sos) return null;
  if (asking)
    return (
      <div className="mb-actions mb-ask">
        <p>Would you like help getting home?</p>
        <button type="button" className="is-yes" onClick={nextMomoScene}>
          Yes, please
        </button>
        <button
          type="button"
          onClick={() => useMomoStory.setState({ asking: false })}
        >
          Not now
        </button>
      </div>
    );
  if (call === "ringing" || call === "connected")
    return (
      <div className="mb-actions">
        <button
          type="button"
          className="is-end"
          onClick={() => phoneCall("hangup")}
        >
          <PhoneOff size={20} aria-hidden="true" /> End call
        </button>
      </div>
    );
  return null;
}

const pages = ["tag", "momo", "heart"] as const;
const pageNames = { tag: "ID tag", momo: "Momo", heart: "Heartbeat" };

/**
 * The current bracelet: ID tag | Momo | heartbeat. Pages follow the finger, a
 * tap on Momo or the side button is Next, and holding for 3 s sends SOS.
 */
export function MomoBracelet() {
  const { index, page } = useMomoStory();
  const low = momoScenes[index]?.id === "battery";
  const reading = useStore((s) => s.battery);
  const battery = low ? LOW_BATTERY : reading;
  const screen = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; timer: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [drag, setDrag] = useState(0);
  const at = pages.indexOf(page);
  useEffect(() => {
    const element = screen.current;
    if (!element) return;
    const fit = () => setScale(element.clientWidth / 300);
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    fit();
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => window.clearTimeout(press.current?.timer), []);
  const go = (to: number) =>
    pages[to] && useMomoStory.setState({ page: pages[to] });
  const next = () => {
    if (page !== "momo") go(1);
    else nextMomoScene();
  };
  const cancel = () => {
    window.clearTimeout(press.current?.timer);
    press.current = null;
    setDrag(0);
  };
  return (
    <>
      <div className="momo-bracelet" aria-label="WayHome bracelet with Momo">
        <img
          src={`${import.meta.env.BASE_URL}story/wayhome-watch.png`}
          alt=""
          draggable={false}
        />
        <div
          className="story-screen-aperture"
          ref={screen}
          data-page={page}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            const onButton = (e.target as Element).closest("button");
            if (!onButton) e.currentTarget.setPointerCapture(e.pointerId);
            press.current = {
              x: e.clientX,
              timer: window.setTimeout(() => {
                cancel();
                useStore.getState().event("SOS");
                go(1);
              }, 3000),
            };
          }}
          onPointerMove={(e) => {
            if (!press.current) return;
            const moved = (e.clientX - press.current.x) / scale;
            if (Math.abs(moved) < 8 && !drag) return;
            window.clearTimeout(press.current.timer);
            const blocked = moved > 0 ? at === 0 : at === pages.length - 1;
            setDrag(blocked ? 0 : Math.max(-300, Math.min(300, moved)));
          }}
          onPointerUp={(e) => {
            if (!press.current) return;
            const moved = (e.clientX - press.current.x) / scale;
            cancel();
            if (moved > 45) go(at - 1);
            else if (moved < -45) go(at + 1);
            else if (
              Math.abs(moved) < 8 &&
              page === "momo" &&
              !(e.target as Element).closest("button")
            )
              next();
          }}
          onPointerCancel={cancel}
          onPointerLeave={() => press.current && cancel()}
        >
          <div
            className="story-live-ui"
            style={{ transform: `scale(${scale})` }}
          >
            <div
              className={`mb-track ${drag ? "is-dragging" : ""}`}
              style={{ transform: `translateX(${drag - at * 300}px)` }}
            >
              <div className="mb-page" inert={page !== "tag"}>
                <IdTagPage />
              </div>
              <div className="mb-page" inert={page !== "momo"}>
                <VoiceCompanion bracelet />
                <MomoActions />
                <span
                  className={`mb-status ${low ? "is-low" : ""}`}
                  aria-label={`Connected, battery ${battery}%`}
                >
                  <i />
                  <b
                    style={{ "--level": battery / 100 } as React.CSSProperties}
                  />
                  {battery}%
                </span>
              </div>
              <div className="mb-page" inert={page !== "heart"}>
                <HeartPage />
              </div>
            </div>
          </div>
        </div>
        <SOSButton
          label="Side button: press for next; SOS"
          className="momo-side-button"
          onShortPress={next}
        />
      </div>
      <nav className="momo-pages" aria-label="Bracelet pages">
        {pages.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={page === name}
            onClick={() => useMomoStory.setState({ page: name })}
          >
            {pageNames[name]}
          </button>
        ))}
      </nav>
    </>
  );
}

/** Narrower than a large phone, so everything on it is drawn bigger. */
const PHONE_WIDTH = 364;

/** Sam's phone: the real caregiver app, fed by this page instead of a pairing. */
export function MomoStoryPhone() {
  const frame = useRef<HTMLIFrameElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ scale: 0.6, height: 844 });
  useEffect(() => {
    const element = screen.current;
    if (!element) return;
    const fit = () => {
      const scale = element.clientWidth / PHONE_WIDTH;
      setSize({ scale, height: element.clientHeight / scale });
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    fit();
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const send = () =>
      frame.current?.contentWindow?.postMessage(
        { wayhomeSnapshot: momoSnapshot() },
        window.location.origin,
      );
    const receive = (event: MessageEvent) => {
      if (
        event.source !== frame.current?.contentWindow ||
        event.origin !== window.location.origin
      )
        return;
      const message = event.data as EmbeddedMessage;
      if (message?.wayhomePhone === "ready") send();
      if (message?.wayhomePhone === "call") phoneCall(message.action);
    };
    window.addEventListener("message", receive);
    const stop = [
      useMomoStory.subscribe((now, before) => {
        if (now.revision !== before.revision || now.call !== before.call)
          send();
      }),
      useStore.subscribe((now, before) => {
        if (now.incident !== before.incident) send();
      }),
    ];
    return () => {
      window.removeEventListener("message", receive);
      stop.forEach((off) => off());
    };
  }, []);
  return (
    <div className="care-phone momo-phone" aria-label="Sam’s phone">
      <div className="phone-island" aria-hidden="true" />
      <div className="momo-phone-screen" ref={screen}>
        <iframe
          ref={frame}
          title="Sam’s phone app"
          src={`${import.meta.env.BASE_URL}#/phone?demo`}
          style={{
            width: PHONE_WIDTH,
            height: size.height,
            transform: `scale(${size.scale})`,
          }}
        />
      </div>
    </div>
  );
}
