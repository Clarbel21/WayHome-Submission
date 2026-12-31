import type { SessionSnapshot } from "./types";
import { wearerPerson, type PhonePerson } from "./phoneProfile";
export interface PhoneMessage {
  id: string;
  kind: "zone" | "sos" | "call" | "resolved" | "update" | "battery";
  title: string;
  body: string;
  at: number;
}
// Locations here are presentation fixtures, never device observations or GPS.
export function phoneMessages(
  snapshot: SessionSnapshot | null,
  person: PhonePerson = wearerPerson(),
): PhoneMessage[] {
  if (!snapshot) return [];
  const who = person.first;
  const events = snapshot.activity;
  const zone = events.find(
    (e) =>
      e.text === "Presentation: Leaving the Zone." ||
      e.text === "Presentation: Momo notices a change.",
  );
  const sos = events.find((e) => e.text.startsWith("Simulated SOS requested"));
  const resolved = events.find(
    (e) => e.text === "Presenter recorded explicit caregiver resolution",
  );
  const messages: PhoneMessage[] = [];
  if (zone)
    messages.push({
      id: `${snapshot.id}:zone`,
      kind: "zone",
      title: zone.text.includes("Momo")
        ? `${who} may be lost`
        : `${who} left the home area`,
      body: zone.text.includes("Momo")
        ? "Momo noticed a repeated corner and started a gentle check-in."
        : "Near Willow Road. Momo has started a gentle check-in.",
      at: zone.at,
    });
  const updates: Record<string, [string, string]> = {
    "Presentation: Past the garden.": [
      `Guiding ${who} home`,
      "Passing the community garden.",
    ],
    "Presentation: Left at the bakery.": [
      `Guiding ${who} home`,
      "Turning left at the neighbourhood bakery.",
    ],
    "Presentation: Walk to the blue gate.": [
      "Near the blue gate",
      "Oak Street · the next familiar place on the route.",
    ],
    "Presentation: Her son calls the police.": [
      `${who} needs your help`,
      `${who} is outside the home area at the blue gate on Oak Street. The nearest police station is 350 m away.`,
    ],
    "Presentation: Help arrives.": [
      "Staged help arrival",
      "Help arrives at the blue gate in the story. This does not resolve an SOS.",
    ],
    "Presentation: Back at home.": [
      "Back home in the story",
      "The staged walk has ended. Any open SOS still needs caregiver review.",
    ],
  };
  for (const [text, [title, body]] of Object.entries(updates)) {
    const event = events.find((e) => e.text === text);
    if (event)
      messages.push({
        id: `${snapshot.id}:${text}`,
        kind: "update",
        title,
        body,
        at: event.at,
      });
  }
  const battery = events.find((e) => e.text === "Presentation: Low battery.");
  if (battery)
    messages.push({
      id: `${snapshot.id}:battery`,
      kind: "battery",
      title: "Bracelet battery is low",
      body: `12% left. Remind ${who} to charge the bracelet tonight.`,
      at: battery.at,
    });
  if (snapshot.incident.active && snapshot.incident.key)
    messages.push({
      id: `${snapshot.id}:sos:${snapshot.incident.key}`,
      kind: "sos",
      title: `${who} asked for help`,
      body: `An SOS was sent from the bracelet. Check in with ${who}.`,
      at: sos?.at || events[0]?.at || snapshot.expiresAt - 14400000,
    });
  if (snapshot.call?.answeredAt)
    messages.push({
      id: `${snapshot.id}:answered:${snapshot.call.id}`,
      kind: "call",
      title: "You answered the call",
      body: snapshot.incident.active
        ? `Stay with ${who}. The help request is still open.`
        : `Your call with ${who} is in the activity history.`,
      at: snapshot.call.answeredAt,
    });
  if (resolved)
    messages.push({
      id: `${snapshot.id}:resolved:${resolved.id}`,
      kind: "resolved",
      title: "Help has been confirmed",
      body: "The caregiver closed the help request after review.",
      at: resolved.at,
    });
  return messages.sort((a, b) => b.at - a.at);
}
interface PhoneLocation {
  x: number;
  y: number;
  place: string;
  distance: string;
  outside: boolean;
  /** Side-by-side demo: where this part of the walk began. */
  from?: { x: number; y: number };
}
/**
 * The guided walk of the side-by-side demo. Every part brings her closer to
 * home, and she turns as the bracelet's arrows say: straight on, left, left.
 */
export const WALK_ROUTE = [
  {
    id: "walk-start",
    x: 390,
    y: 156,
    place: "Willow Road",
    distance: "400 m from home",
  },
  {
    id: "walk-garden",
    x: 265,
    y: 138,
    place: "Garden gate",
    distance: "240 m from home",
  },
  {
    id: "walk-bakery",
    x: 190,
    y: 188,
    place: "The bakery",
    distance: "120 m from home",
  },
  {
    id: "walk-gate",
    x: 176,
    y: 230,
    place: "Blue gate",
    distance: "Almost home",
  },
];
export function phoneLocation(snapshot: SessionSnapshot | null): PhoneLocation {
  const slide = snapshot?.slide.id ?? "";
  if (slide === "zone-out" || slide === "family-call")
    return { ...WALK_ROUTE[0], outside: true };
  const leg = WALK_ROUTE.findIndex((stop) => stop.id === slide);
  if (leg > 0)
    return { ...WALK_ROUTE[leg], outside: false, from: WALK_ROUTE[leg - 1] };
  const messages = phoneMessages(snapshot);
  const outside = messages.some((m) => m.kind === "zone") || !!snapshot?.call;
  const home =
    snapshot?.slide.id === "closing" || snapshot?.slide.id === "home";
  const atGate = ["gate", "call", "police", "arrive"].includes(
    snapshot?.slide.id ?? "",
  );
  if (atGate)
    return {
      x: 315,
      y: 153,
      place: "Blue gate · Oak Street",
      distance: "Staged location",
      outside: true,
    };
  return home
    ? {
        x: 190,
        y: 269,
        place: "Garden Lane",
        distance: "Near home",
        outside: false,
      }
    : outside
      ? {
          x: 315,
          y: 153,
          place: "Willow Road",
          distance: "280 m from home",
          outside: true,
        }
      : {
          x: 222,
          y: 229,
          place: "Garden Lane",
          distance: "120 m from home",
          outside: false,
        };
}
export function messageTime(at: number) {
  return new Date(at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
export function newestAlert(messages: PhoneMessage[]) {
  // An urgent request is always above a location message, regardless of order.
  return (
    messages.find((m) => m.kind === "sos") ||
    messages.find((m) => m.kind === "zone") ||
    messages.find((m) => m.kind === "battery")
  );
}

/** The fictional police station near the blue gate (presentation fixture). */
export const POLICE_STATION = {
  name: "Oak Street Police Station",
  distance: "350 m",
  walk: "about 4 minutes away",
  x: 252,
  y: 66,
};
/** The police step of the stage script, once per room: the phone asks for help. */
export function policeRequest(snapshot: SessionSnapshot | null) {
  if (!snapshot || snapshot.ended) return null;
  const event = snapshot.activity.find(
    (e) => e.text === "Presentation: Her son calls the police.",
  );
  return event ? `${snapshot.id}:police:${event.id}` : null;
}
