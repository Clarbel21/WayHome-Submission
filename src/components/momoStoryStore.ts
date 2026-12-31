import { create } from "zustand";
import { useStore } from "../store";
import { useCaregiverPopups } from "../services/caregiverPopup";
import { prepareStoryPlaces } from "../presentation/voiceModel";
import { buildPresentation } from "../presentation/presentationFlow";
import {
  playScriptCue,
  stagedCall,
  type ScriptCueId,
} from "../presentation/scriptStory";
import { stopTheatre, useTheatre } from "../presentation/theatre";
import type { SessionSnapshot, SharedCall } from "../connected/types";

/** The stage story as clickable scenes for the side-by-side demo. */
const labels: [ScriptCueId, string][] = [
  ["walk", "The usual walk"],
  ["notice", "Momo notices"],
  ["offer", "Momo offers help"],
  ["garden", "Home: garden"],
  ["bakery", "Home: bakery"],
  ["gate", "Home: blue gate"],
  ["call", "Calls her son"],
  ["police", "Police help"],
  ["arrive", "Help arrives"],
  ["home", "Back at home"],
];
const slides = buildPresentation();
export const momoScenes = labels.map(([id, label]) => ({
  id,
  label,
  // The phone app recognises each scene by its presentation title.
  title: slides.find((slide) => slide.id === id)!.title.join(" "),
}));

type BraceletPage = "tag" | "momo" | "heart";
interface MomoStory {
  index: number;
  run: string;
  revision: number;
  activity: SessionSnapshot["activity"];
  call: SharedCall | null;
  /** "Call family" was pressed on the heartbeat page. */
  familyCall: boolean;
  page: BraceletPage;
  error: string;
}
const newRun = () => `demo-${crypto.randomUUID()}`;
export const useMomoStory = create<MomoStory>(() => ({
  index: 0,
  run: newRun(),
  revision: 0,
  activity: [],
  call: null,
  familyCall: false,
  page: "momo",
  error: "",
}));

export const incidentOpen = (s = useStore.getState()) =>
  !!s.incident && s.incident.stage !== "resolved";

const ring = (): SharedCall => ({
  id: crypto.randomUUID(),
  incidentKey: "side-by-side",
  kind: "script",
  status: "ringing",
  answeredAt: null,
});

export function showMomoScene(index: number) {
  const scene = momoScenes[index];
  if (!scene || incidentOpen()) return;
  prepareStoryPlaces();
  stagedCall.waitForPhone = true;
  if (!playScriptCue(scene.id)) {
    useMomoStory.setState({ error: useTheatre.getState().error });
    return;
  }
  // These belong to the older phone view; the phone app has its own messages.
  useCaregiverPopups.getState().clear();
  useMomoStory.setState((state) => {
    const back = index <= state.index;
    const run = back ? newRun() : state.run;
    const known = new Map(
      back ? [] : state.activity.map((entry) => [entry.id, entry]),
    );
    const now = Date.now();
    const activity = momoScenes
      .slice(0, index + 1)
      .map(
        (item, i) =>
          known.get(item.id) ?? {
            id: item.id,
            text: `Presentation: ${item.title}`,
            at: now - (index - i) * 1000,
          },
      )
      .reverse();
    return {
      index,
      run,
      revision: state.revision + 1,
      activity,
      call: scene.id === "call" ? ring() : null,
      familyCall: false,
      page: "momo",
      error: "",
    };
  });
}

/** Call family on the heartbeat page: the same simulated call to Sam. */
export function callFamily() {
  if (incidentOpen()) return;
  useMomoStory.setState({ familyCall: true, call: ring() });
}

export function phoneCall(action: "answer" | "decline" | "hangup") {
  const { call, familyCall } = useMomoStory.getState();
  if (!call) return;
  const answered = action === "answer";
  useMomoStory.setState({
    call: {
      ...call,
      status: answered ? "answered" : action === "decline" ? "declined" : "ended",
      answeredAt: answered ? Date.now() : call.answeredAt,
    },
    familyCall: familyCall && answered,
  });
  if (!familyCall) useTheatre.setState({ call: answered ? "connected" : "none" });
}

export function stopMomoStory() {
  stopTheatre();
  stagedCall.waitForPhone = false;
  useCaregiverPopups.getState().clear();
  useMomoStory.setState({ call: null, familyCall: false, page: "momo" });
}

/** What the presentation would send to the paired phone at this moment. */
export function momoSnapshot(): SessionSnapshot {
  const state = useMomoStory.getState(),
    { incident } = useStore.getState(),
    scene = momoScenes[state.index];
  return {
    id: state.run,
    revision: state.revision,
    expiresAt: Date.now() + 14_400_000,
    ended: false,
    presenterOnline: true,
    phoneOnline: true,
    slide: {
      id: scene.id,
      title: scene.title,
      index: state.index,
      total: momoScenes.length,
    },
    incident: {
      key: incident ? `${incident.id}:${incident.revision}` : null,
      active: incidentOpen(),
    },
    call: state.call,
    activity: state.activity,
  };
}
