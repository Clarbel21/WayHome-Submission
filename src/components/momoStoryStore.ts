import { create } from "zustand";
import { useStore } from "../store";
import { useCaregiverPopups } from "../services/caregiverPopup";
import { prepareStoryPlaces } from "../presentation/voiceModel";
import {
  playScriptCue,
  stagedCall,
  type ScriptCue,
  type ScriptCueId,
} from "../presentation/scriptStory";
import { stageLines } from "../presentation/voiceScript";
import { stopTheatre, useTheatre } from "../presentation/theatre";
import type { SessionSnapshot, SharedCall } from "../connected/types";

interface Step {
  /** Tells the phone app where she is; "home" is the end of the walk. */
  id: string;
  /** The phone app recognises each moment by this title. */
  title: string;
  /** The stage cue shown on the bracelet, with any changes for this demo. */
  cue: ScriptCueId;
  change?: Partial<ScriptCue>;
}
interface Situation {
  id: string;
  label: string;
  /** She was already out of the home area before this moment began. */
  outside?: boolean;
  steps: Step[];
}

/** The walk: straight past the garden, left at the bakery, left at the gate. */
const walkHome: Step[] = [
  { id: "walk-garden", title: "Past the garden.", cue: "garden" },
  { id: "walk-bakery", title: "Left at the bakery.", cue: "bakery" },
  { id: "walk-gate", title: "Walk to the blue gate.", cue: "gate" },
  {
    id: "home",
    title: "Back at home.",
    cue: "home",
    change: { notify: ["Mum is home", "She followed the familiar places"] },
  },
];

/** Separate situations, playable in any order. Next plays them top to bottom. */
export const momoScenes: Situation[] = [
  {
    id: "zone-out",
    label: "Walks out of safe zone",
    steps: [
      {
        id: "zone-out",
        title: "Leaving the Zone.",
        cue: "notice",
        change: {
          line: stageLines.dinner,
          caption: "Outside the safe zone",
          notify: [
            "Mum left the home area",
            "Near Willow Road · simulated",
            true,
          ],
        },
      },
      ...walkHome,
    ],
  },
  {
    id: "family-call",
    label: "Calls family",
    outside: true,
    steps: [
      {
        id: "family-call",
        title: "She calls her son.",
        cue: "call",
        change: {
          notify: ["Mum is calling", "Near Willow Road · simulated", true],
        },
      },
    ],
  },
  {
    id: "walk-home",
    label: "Walks back home",
    outside: true,
    steps: walkHome,
  },
  {
    id: "talk",
    label: "Talks to Momo",
    steps: [
      {
        id: "talk",
        title: "A little company.",
        cue: "walk",
        change: {
          phase: "chat",
          line: stageLines.hello,
          caption: "Talking to Momo",
        },
      },
    ],
  },
  {
    id: "battery",
    label: "Low battery",
    steps: [
      {
        id: "battery",
        title: "Low battery.",
        cue: "walk",
        change: {
          caption: "Low battery",
          notify: ["Bracelet battery is low", "12% left · simulated reading"],
        },
      },
    ],
  },
  {
    id: "police",
    label: "Calls police",
    outside: true,
    steps: [
      { id: "police", title: "Her son calls the police.", cue: "police" },
    ],
  },
];
/** Before the first button: an ordinary walk, with nothing to report. */
export const CALM = -1;
const calm: Situation = {
  id: "calm",
  label: "",
  steps: [{ id: "walk", title: "The usual walk.", cue: "walk" }],
};
const situation = (index: number) =>
  index === CALM ? calm : momoScenes[index];
/** The simulated reading while the low battery situation is showing. */
export const LOW_BATTERY = 12;

type BraceletPage = "tag" | "momo" | "heart";
interface MomoStory {
  index: number;
  step: number;
  run: string;
  revision: number;
  activity: SessionSnapshot["activity"];
  call: SharedCall | null;
  /** "Call family" was pressed on the heartbeat page. */
  familyCall: boolean;
  /** Momo is asking whether she wants to be guided home. */
  asking: boolean;
  page: BraceletPage;
  error: string;
}
const newRun = () => `demo-${crypto.randomUUID()}`;
export const useMomoStory = create<MomoStory>(() => ({
  index: CALM,
  step: 0,
  run: newRun(),
  revision: 0,
  activity: [],
  call: null,
  familyCall: false,
  asking: false,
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

export function showMomoScene(index: number, step = 0) {
  const scene = situation(index);
  const shown = scene?.steps[step];
  if (!shown || incidentOpen()) return;
  prepareStoryPlaces();
  stagedCall.waitForPhone = true;
  if (!playScriptCue(shown.cue, shown.change)) {
    useMomoStory.setState({ error: useTheatre.getState().error });
    return;
  }
  // These belong to the older phone view; the phone app has its own messages.
  useCaregiverPopups.getState().clear();
  useMomoStory.setState((state) => {
    const now = Date.now();
    const entry = ({ id, title }: Step, at = now) => ({
      id,
      text: `Presentation: ${title}`,
      at,
    });
    // Each situation starts with a clean phone, so any button works at any time.
    const continues = index === state.index && step === state.step + 1;
    const activity = continues
      ? [entry(shown), ...state.activity]
      : [
          ...scene.steps
            .slice(0, step + 1)
            .map((item, i) => entry(item, now - (step - i) * 1000))
            .reverse(),
          // Old enough to be history: the phone does not announce it again.
          ...(scene.outside
            ? [entry(momoScenes[0].steps[0], now - 5 * 60_000)]
            : []),
        ];
    return {
      index,
      step,
      run: continues ? state.run : newRun(),
      revision: state.revision + 1,
      activity,
      call: shown.cue === "call" ? ring() : null,
      familyCall: false,
      asking: shown.id === "zone-out",
      page: "momo",
      error: "",
    };
  });
}

/** Next: the rest of this situation, then the following one. */
export function nextMomoScene() {
  const { index, step, asking } = useMomoStory.getState();
  const declined = situation(index).steps[step].id === "zone-out" && !asking;
  if (!declined && step < situation(index).steps.length - 1)
    showMomoScene(index, step + 1);
  else showMomoScene(index + 1);
}
export function previousMomoScene() {
  const { index, step } = useMomoStory.getState();
  if (step) showMomoScene(index, step - 1);
  else showMomoScene(index - 1);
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
      status: answered
        ? "answered"
        : action === "decline"
          ? "declined"
          : "ended",
      answeredAt: answered ? Date.now() : call.answeredAt,
    },
    familyCall: familyCall && answered,
  });
  if (!familyCall)
    useTheatre.setState({ call: answered ? "connected" : "none" });
}

export function stopMomoStory() {
  stopTheatre();
  stagedCall.waitForPhone = false;
  useCaregiverPopups.getState().clear();
  useMomoStory.setState({
    call: null,
    familyCall: false,
    asking: false,
    page: "momo",
  });
}

/** What the presentation would send to the paired phone at this moment. */
export function momoSnapshot(): SessionSnapshot {
  const state = useMomoStory.getState(),
    { incident } = useStore.getState(),
    shown = situation(state.index).steps[state.step];
  return {
    id: state.run,
    revision: state.revision,
    expiresAt: Date.now() + 14_400_000,
    ended: false,
    presenterOnline: true,
    phoneOnline: true,
    slide: {
      id: shown.id,
      title: shown.title,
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
