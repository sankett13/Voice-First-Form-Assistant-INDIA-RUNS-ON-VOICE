"use client";

/**
 * Side by side, the two copies of the form scroll together. Whichever pane the person scrolls
 * leads, and the other follows field by field: the field at the top edge of the leading pane
 * is brought to the same place in the other pane. The two languages make the copies slightly
 * different heights, so matching by field stays aligned where a plain percentage would drift.
 *
 * Only scrolling done by the person leads (wheel, trackpad, touch, scrollbar, keys). The app's
 * own scrolling to the active question happens in both panes already and is left alone.
 */
import { useCallback, useEffect, useRef } from "react";

type PaneId = "user" | "form";

/** Scrolls `follower` so it shows the same part of the form as `leader`. */
export function alignPane(leader: HTMLElement, follower: HTMLElement): void {
  if (follower.clientHeight === 0) return; // hidden (one pane at a time on a phone)
  const leaderMax = leader.scrollHeight - leader.clientHeight;
  if (leader.scrollTop <= 0) {
    follower.scrollTop = 0;
    return;
  }
  if (leader.scrollTop >= leaderMax - 1) {
    follower.scrollTop = follower.scrollHeight;
    return;
  }

  const edge = leader.getBoundingClientRect().top;
  const followerEdge = follower.getBoundingClientRect().top;
  for (const cell of leader.querySelectorAll<HTMLElement>("[data-cell]")) {
    const box = cell.getBoundingClientRect();
    if (box.bottom <= edge) continue;
    const twin = follower.querySelector<HTMLElement>(`[data-cell="${CSS.escape(cell.dataset.cell ?? "")}"]`);
    if (!twin) break;
    const twinBox = twin.getBoundingClientRect();
    // A field cut by the top edge: keep the same share of it hidden. A field below the edge
    // (the letterhead is above the first field): keep the same gap above it.
    const target = box.top < edge ? twinBox.top + ((edge - box.top) / box.height) * twinBox.height - followerEdge : twinBox.top - followerEdge - (box.top - edge);
    follower.scrollTop += target;
    return;
  }

  // No fields to match: fall back to the same fraction of the way down.
  follower.scrollTop = (leader.scrollTop / leaderMax) * (follower.scrollHeight - follower.clientHeight);
}

const LEAD_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/** Returns a ref for each pane's scroll box. Syncing is on while `enabled` (side by side). */
export function useSyncedScroll(enabled: boolean) {
  const panes = useRef<Record<PaneId, HTMLElement | null>>({ user: null, form: null });

  useEffect(() => {
    const user = panes.current.user;
    const form = panes.current.form;
    if (!enabled || !user || !form) return;

    let leader: HTMLElement | null = null;
    let release: ReturnType<typeof setTimeout> | undefined;
    // The person is scrolling this pane; it leads until things have been still for a moment.
    const holdLead = (pane: HTMLElement) => {
      leader = pane;
      clearTimeout(release);
      release = setTimeout(() => (leader = null), 250);
    };

    const pairs: [HTMLElement, HTMLElement][] = [
      [user, form],
      [form, user],
    ];
    const cleanups = pairs.flatMap(([pane, other]) => {
      const lead = () => holdLead(pane);
      const follow = () => {
        if (leader !== pane) return;
        holdLead(pane); // momentum scrolling keeps the lead
        alignPane(pane, other);
      };
      LEAD_EVENTS.forEach((type) => pane.addEventListener(type, lead, { passive: true }));
      pane.addEventListener("scroll", follow, { passive: true });
      return [
        () => {
          LEAD_EVENTS.forEach((type) => pane.removeEventListener(type, lead));
          pane.removeEventListener("scroll", follow);
        },
      ];
    });

    return () => {
      clearTimeout(release);
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [enabled]);

  return useCallback((id: PaneId) => (node: HTMLElement | null) => {
    panes.current[id] = node;
  }, []);
}
