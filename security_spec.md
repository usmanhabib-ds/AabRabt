# AabRabt Security Specification

## 1. Data Invariants
1. **Authentication Gate**: Every read and write requires an authenticated Firebase session (`request.auth != null`), established silently via Anonymous Sign-In.
2. **Ownership Integrity**: On `/reports/{reportId}` creation, `ownerUid` must strictly equal `request.auth.uid`. Only `ownerUid` may delete the report or transition its `status` (`Pending`/`Jaari` -> `Jaari`/`Hal Shuda`).
3. **Immutable Fields**: `ownerUid` and `createdAt` can never be altered after creation. `problemType`, `area`, `landmark`, `description`, `photoDataUrl`, `photoSizeKb`, `lat`, `lng`, and `locationSource` cannot be altered on update.
4. **Terminal State Lock**: Once `status == 'Hal Shuda'`, no further updates (status changes or upvotes) are permitted on that report.
5. **Single Atomic Upvote**: A user other than the report owner may upvote a non-closed report **at most once**, strictly enforced via a batched write that creates `/reports/{reportId}/upvotes/{request.auth.uid}` and increments `/reports/{reportId}.upvoteCount` by exactly `1`.
6. **Zero PII & Bounded Storage**: Reports contain no emails, phone numbers, or real names. Optional `photoDataUrl` must be a valid JPEG base64 data URL `<= 270000` chars (`< 200 KB` binary) with `photoSizeKb <= 200`.
7. **Temporal Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time`.
8. **Strict Key & Type Enforcement**: No shadow/ghost fields allowed on create or update; document IDs must match `^[a-zA-Z0-9_\\-]+$` and `<= 128` chars.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Create**: Creating `/reports/r1` without `request.auth`. -> `PERMISSION_DENIED`
2. **Owner Spoofing**: Signed-in user `uid_a` creates `/reports/r2` with `ownerUid: "uid_b"`. -> `PERMISSION_DENIED`
3. **Fake Initial Status**: Creating `/reports/r3` with `status: "Hal Shuda"`. -> `PERMISSION_DENIED`
4. **Fake Initial Upvotes**: Creating `/reports/r4` with `upvoteCount: 99`. -> `PERMISSION_DENIED`
5. **Shadow / Ghost Field**: Creating `/reports/r5` with extra field `isVerified: true`. -> `PERMISSION_DENIED`
6. **Oversized Photo Blob**: Creating `/reports/r6` with `photoDataUrl` length > 270,000 chars or `photoSizeKb: 450`. -> `PERMISSION_DENIED`
7. **Client Timestamp Forgery**: Creating `/reports/r7` with client-provided past `createdAt`. -> `PERMISSION_DENIED`
8. **ID Poisoning**: Creating `/reports/bad$id!!` or 200-char ID. -> `PERMISSION_DENIED`
9. **Non-Owner Delete**: User `uid_b` tries to delete report owned by `uid_a`. -> `PERMISSION_DENIED`
10. **Non-Owner Close**: User `uid_b` tries to update `status` to `"Hal Shuda"` on `uid_a`'s report. -> `PERMISSION_DENIED`
11. **Double Upvote / Unpaired Increment**: User `uid_b` increments `upvoteCount` without creating `/upvotes/uid_b` in the same batch, or creates a second upvote, or increments by `+5`. -> `PERMISSION_DENIED`
12. **Self-Upvote or Update After Solved**: Owner `uid_a` tries to upvote own report, or tries to reopen a `"Hal Shuda"` report back to `"Pending"`. -> `PERMISSION_DENIED`
