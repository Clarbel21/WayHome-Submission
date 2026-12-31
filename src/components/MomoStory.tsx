import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Leaf,
  Phone,
  PhoneOff,
  Play,
  ShieldAlert,
  Siren,
  X,
} from "lucide-react";
import { PhoneMap } from "../connected/PhoneMap";
import { phoneLocation, POLICE_STATION } from "../connected/phoneExperience";
import { usePhonePerson } from "../connected/phoneProfile";
import type { SessionSnapshot } from "../connected/types";
import "../connected/connected.css";
import "../connected/phone-design.css";
import "../presentation/presentation.css";
import { useCallTimer } from "../presentation/CallCard";
import { scriptCues } from "../presentation/scriptStory";
import { disposeTheatreAudio, useTheatre } from "../presentation/theatre";
import {
  VoiceCompanion,
  type VoiceWatchHandle,
} from "../presentation/VoiceCompanion";
import { useStore } from "../store";
import {
  exitMomoStory,
  momoScenes,
  showMomoScene,
  useMomoStory,
} from "./momoStoryStore";
import "./momo-story.css";

/** Demo controls: start button, then the scene list with Back and Next. */
export function MomoStoryControls({
  disabled,
  onStart,
}: {
  disabled: boolean;
  onStart: () => void;
}) {
  const { index, error } = useMomoStory();
  const incidentOpen = useStore(
    (s) =>
      s.mode === "EMERGENCY_SIMULATED" ||
      (!!s.incident && s.incident.stage !== "resolved"),
  );
  // A real SOS always gets the normal watch and phone back.
  useEffect(() => {
    if (incidentOpen) exitMomoStory();
  }, [incidentOpen]);
  useEffect(
    () => () => {
      exitMomoStory();
      disposeTheatreAudio();
    },
    [],
  );
  if (index === null)
    return (
      <button
        type="button"
        className="demo-chip presenter-start"
        disabled={disabled}
        onClick={() => {
          onStart();
          showMomoScene(0);
        }}
      >
        <Play size={15} aria-hidden="true" /> Momo’s story
      </button>
    );
  const last = index === momoScenes.length - 1;
  return (
    <section className="momo-controls" aria-label="Momo’s story">
      <span className="demo-stage-label">
        Momo’s story · {index + 1} of {momoScenes.length}
      </span>
      <ol>
        {momoScenes.map((scene, i) => (
          <li key={scene.id}>
            <button
              type="button"
              className={`demo-chip ${i === index ? "active" : ""}`}
              aria-current={i === index ? "step" : undefined}
              onClick={() => showMomoScene(i)}
            >
              <span className="momo-step" aria-hidden="true">
                {i < index ? <Check size={12} /> : i + 1}
              </span>
              {scene.label}
            </button>
          </li>
        ))}
      </ol>
      {error && <p role="alert">{error}</p>}
      <div className="momo-nav">
        <button
          type="button"
          className="demo-chip"
          aria-label="Previous scene"
          disabled={index === 0}
          onClick={() => showMomoScene(index - 1)}
        >
          <ArrowLeft size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="demo-chip presenter-start"
          onClick={() => showMomoScene(last ? 0 : index + 1)}
        >
          {last ? "Start again" : "Next"}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
      <button type="button" className="demo-chip" onClick={exitMomoStory}>
        <X size={15} aria-hidden="true" /> Exit story
      </button>
    </section>
  );
}

/** The current bracelet: Momo fills the screen; the side button is Next. */
export function MomoBracelet() {
  const index = useMomoStory((s) => s.index) ?? 0;
  const screen = useRef<HTMLDivElement>(null);
  const voice = useRef<VoiceWatchHandle>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const element = screen.current;
    if (!element) return;
    const fit = () => setScale(element.clientWidth / 300);
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    fit();
    return () => observer.disconnect();
  }, []);
  return (
    <div className="momo-bracelet" aria-label="WayHome bracelet with Momo">
      <img
        src={`${import.meta.env.BASE_URL}story/wayhome-watch.png`}
        alt=""
        draggable={false}
      />
      <div className="story-screen-aperture" ref={screen}>
        <div className="story-live-ui" style={{ transform: `scale(${scale})` }}>
          <VoiceCompanion ref={voice} />
        </div>
      </div>
      <button
        type="button"
        className="momo-side-button"
        aria-label="Bracelet side button, next scene"
        disabled={index === momoScenes.length - 1}
        onClick={() => showMomoScene(index + 1)}
      />
    </div>
  );
}

function storySnapshot(index: number): SessionSnapshot {
  const scene = momoScenes[index];
  const activity = momoScenes
    .slice(0, index + 1)
    .some((item) => item.id === "notice")
    ? [{ id: "notice", text: "Presentation: Momo notices a change.", at: 0 }]
    : [];
  return {
    id: "side-by-side",
    revision: index,
    expiresAt: 0,
    ended: false,
    presenterOnline: true,
    phoneOnline: true,
    slide: {
      id: scene.id,
      title: scene.label,
      index,
      total: momoScenes.length,
    },
    incident: { key: null, active: false },
    call: null,
    activity,
  };
}

/** Her son's phone, in the caregiver app's current design. Nothing is dialled. */
export function MomoStoryPhone() {
  const index = useMomoStory((s) => s.index) ?? 0;
  const call = useTheatre((s) => s.call);
  const time = useCallTimer(call);
  const person = usePhonePerson();
  const scene = momoScenes[index].id;
  const snapshot = useMemo(() => storySnapshot(index), [index]);
  const location = phoneLocation(snapshot);
  const notify = scriptCues[scene].notify;
  const [help, setHelp] = useState<"ask" | "calling" | "done">("ask");
  useEffect(() => setHelp("ask"), [index]);
  useEffect(() => {
    if (help !== "calling") return;
    const timer = window.setTimeout(() => setHelp("done"), 1800);
    return () => clearTimeout(timer);
  }, [help]);
  const outside = location.outside;
  return (
    <div className="care-phone momo-phone" aria-label="Sam’s phone">
      <div className="phone-island" aria-hidden="true" />
      <div className="cg-app momo-phone-app">
        {scene === "call" && call !== "none" ? (
          <section className="momo-call" aria-label="Call from the bracelet">
            <small>{call === "ringing" ? "INCOMING CALL" : "CONNECTED"}</small>
            <span className="cg-avatar">{person.initials}</span>
            <h2>{person.first}</h2>
            <p>
              {call === "ringing"
                ? "Calling from her bracelet"
                : `${time} · Blue gate, Oak Street`}
            </p>
            <div>
              {call === "ringing" && (
                <button
                  type="button"
                  className="is-answer"
                  onClick={() => useTheatre.setState({ call: "connected" })}
                >
                  <Phone size={22} aria-hidden="true" />
                  Answer
                </button>
              )}
              <button
                type="button"
                className="is-end"
                onClick={() => useTheatre.setState({ call: "none" })}
              >
                <PhoneOff size={22} aria-hidden="true" />
                {call === "ringing" ? "Decline" : "End call"}
              </button>
            </div>
          </section>
        ) : (
          <>
            <header className="momo-phone-head">
              <Leaf size={16} aria-hidden="true" />
              <strong>WayHome</strong>
              <span className="cg-avatar">{person.initials}</span>
            </header>
            <PhoneMap snapshot={snapshot} police={scene === "police"} expanded />
            {scene === "police" ? (
              <section className="momo-police" aria-label="Police help">
                <h2>
                  {help === "done" ? (
                    <Check size={18} aria-hidden="true" />
                  ) : (
                    <ShieldAlert size={18} aria-hidden="true" />
                  )}
                  {help === "done"
                    ? "Help is on the way"
                    : `${person.first} needs your help`}
                </h2>
                <p>
                  <Siren size={14} aria-hidden="true" /> {POLICE_STATION.name} ·{" "}
                  {POLICE_STATION.distance}
                </p>
                {help === "ask" ? (
                  <>
                    <button
                      type="button"
                      className="cg-primary"
                      onClick={() => setHelp("calling")}
                    >
                      Yes, call them for me <Phone size={15} />
                    </button>
                    <button
                      type="button"
                      className="cg-secondary"
                      onClick={() => setHelp("calling")}
                    >
                      I’ll call them myself
                    </button>
                  </>
                ) : (
                  <p role="status">
                    {help === "calling"
                      ? "Calling and sharing her location…"
                      : `The police know where ${person.first} is.`}
                  </p>
                )}
              </section>
            ) : (
              <section
                className={`momo-update ${outside && notify?.[2] ? "is-urgent" : ""}`}
                role="status"
              >
                <span>
                  {notify ? <Bell size={17} /> : <Check size={17} />}
                </span>
                <div>
                  <strong>
                    {notify?.[0] ??
                      (outside ? "Momo is checking in" : "All is calm")}
                  </strong>
                  <p>
                    {notify?.[1] ?? `${location.place} · ${location.distance}`}
                  </p>
                </div>
              </section>
            )}
            <small className="momo-note">Demo only · nothing is dialled</small>
          </>
        )}
      </div>
    </div>
  );
}
