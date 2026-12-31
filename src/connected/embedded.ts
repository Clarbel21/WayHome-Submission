import { useConnection } from "./session";
import type { SessionSnapshot } from "./types";

/**
 * The side-by-side demo shows this very phone app in a frame (#/phone?demo).
 * There is no service or pairing then: the page around it sends the snapshots
 * and receives the call buttons.
 */
export const embeddedPhone =
  typeof window !== "undefined" &&
  window.parent !== window &&
  window.location.hash.startsWith("#/phone?demo");

export type EmbeddedCallAction = "answer" | "decline" | "hangup";
export type EmbeddedMessage =
  | { wayhomePhone: "ready" }
  | { wayhomePhone: "call"; action: EmbeddedCallAction };

function post(message: EmbeddedMessage) {
  window.parent.postMessage(message, window.location.origin);
}

export function connectEmbedded() {
  const receive = (event: MessageEvent) => {
    if (event.source !== window.parent || event.origin !== location.origin)
      return;
    const snapshot = event.data?.wayhomeSnapshot as SessionSnapshot | undefined;
    if (snapshot)
      useConnection.setState({ snapshot, status: "online", error: "" });
  };
  window.addEventListener("message", receive);
  post({ wayhomePhone: "ready" });
  return () => window.removeEventListener("message", receive);
}

export function embeddedCall(action: EmbeddedCallAction) {
  post({ wayhomePhone: "call", action });
}
