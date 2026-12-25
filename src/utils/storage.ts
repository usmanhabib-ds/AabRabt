// Tracks UI highlight state for reports already upvoted by this anonymous UID.
// Server-side Firestore rules strictly enforce one upvote per user regardless of localStorage.
export function loadUpvotedIds(uid: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(`aabrabt_upvotes_${uid}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

export function saveUpvotedIds(uid: string, ids: Set<string>): void {
  try {
    window.localStorage.setItem(
      `aabrabt_upvotes_${uid}`,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore storage quota issues for pure UI hint
  }
}
