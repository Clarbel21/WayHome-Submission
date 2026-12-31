import { create } from "zustand";
import { useStore } from "../store";
import { useZone } from "../zone/store";
import { useCaregiverPopups } from "../services/caregiverPopup";
import { prepareStoryPlaces } from "../presentation/voiceModel";
import { playScriptCue, type ScriptCueId } from "../presentation/scriptStory";
import { stopTheatre, useTheatre } from "../presentation/theatre";
import { useWatchUi } from "./watchUi";

/** The newest stage story, as clickable scenes for the side-by-side demo. */
export const momoScenes: { id: ScriptCueId; label: string }[] = [
  { id: "walk", label: "The usual walk" },
  { id: "notice", label: "Momo notices" },
  { id: "offer", label: "Momo offers help" },
  { id: "garden", label: "Home: garden" },
  { id: "bakery", label: "Home: bakery" },
  { id: "gate", label: "Home: blue gate" },
  { id: "call", label: "Calls her son" },
  { id: "police", label: "Police help" },
  { id: "arrive", label: "Help arrives" },
  { id: "home", label: "Back at home" },
];

// Tab-local. The scenes never touch the core incident or device readings.
export const useMomoStory = create<{ index: number | null; error: string }>(
  () => ({ index: null, error: "" }),
);

export function showMomoScene(index: number) {
  const scene = momoScenes[index];
  if (!scene) return;
  if (useMomoStory.getState().index === null) {
    const ui = useWatchUi.getState();
    ui.closeGame();
    ui.closeMemories();
    useZone.getState().reset();
    useStore.getState().reset({ preserveContent: true });
    prepareStoryPlaces();
  }
  if (playScriptCue(scene.id)) useMomoStory.setState({ index, error: "" });
  else useMomoStory.setState({ error: useTheatre.getState().error });
}

export function exitMomoStory() {
  if (useMomoStory.getState().index === null) return;
  stopTheatre();
  useCaregiverPopups.getState().clear();
  useMomoStory.setState({ index: null, error: "" });
}
