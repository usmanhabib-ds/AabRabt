/**
 * Verification specification for AabRabt Firestore Security Rules.
 * Run with @firebase/rules-unit-testing against a local Firestore emulator.
 */

export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated create report', expected: 'PERMISSION_DENIED' },
  { name: 'Owner UID spoofing on create', expected: 'PERMISSION_DENIED' },
  { name: 'Create report with status Hal Shuda', expected: 'PERMISSION_DENIED' },
  { name: 'Create report with upvoteCount > 0', expected: 'PERMISSION_DENIED' },
  { name: 'Create report with shadow field isVerified', expected: 'PERMISSION_DENIED' },
  { name: 'Create report with oversized photoDataUrl (>270000 chars)', expected: 'PERMISSION_DENIED' },
  { name: 'Create report with spoofed client createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { name: 'Create report with invalid document ID characters', expected: 'PERMISSION_DENIED' },
  { name: 'Non-owner attempts to delete report', expected: 'PERMISSION_DENIED' },
  { name: 'Non-owner attempts to set status Hal Shuda', expected: 'PERMISSION_DENIED' },
  { name: 'Upvote increment without atomic upvote doc or +5 jump', expected: 'PERMISSION_DENIED' },
  { name: 'Owner self-upvote or reopening a Hal Shuda report', expected: 'PERMISSION_DENIED' },
] as const;

export const ALLOWED_CASES = [
  { name: 'Signed-in anonymous user lists valid reports', expected: 'ALLOWED' },
  { name: 'Signed-in anonymous user creates valid Pending report with 0 upvotes', expected: 'ALLOWED' },
  { name: 'Owner updates own Pending report to Hal Shuda', expected: 'ALLOWED' },
  { name: 'Owner deletes own report', expected: 'ALLOWED' },
  { name: 'Non-owner atomically upvotes report once (+1 and upvote doc)', expected: 'ALLOWED' },
] as const;
