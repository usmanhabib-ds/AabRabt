/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInAnonymously, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertCircle,
  ClipboardList,
  Droplets,
  FilePlus2,
  Loader2,
  Map,
  RefreshCw,
  X,
} from 'lucide-react';
import { MapScreen } from './components/MapScreen';
import { PaaniScreen } from './components/PaaniScreen';
import { ReportScreen } from './components/ReportScreen';
import { ReportsScreen } from './components/ReportsScreen';
import {
  auth,
  db,
  formatFriendlyFirebaseError,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import {
  DraftLocation,
  NewReportDraft,
  ReportStatus,
  TabId,
  WaterReport,
} from './types';
import { loadUpvotedIds, saveUpvotedIds } from './utils/storage';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof FilePlus2 }[] = [
  { id: 'report', label: 'Report', icon: FilePlus2 },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'reports', label: 'Meri Reports', icon: ClipboardList },
  { id: 'paani', label: 'Paani', icon: Droplets },
];

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return new Date().toISOString();
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('report');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');

  const [reports, setReports] = useState<WaterReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState<boolean>(true);
  const [upvotedIds, setUpvotedIds] = useState<Set<string>>(new Set());

  const [focusReportId, setFocusReportId] = useState<string | null>(null);
  const [draftLocation, setDraftLocation] = useState<DraftLocation | null>(null);
  const [banner, setBanner] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  const attemptAnonymousSignIn = useCallback(async () => {
    setAuthError('');
    try {
      await signInAnonymously(auth);
    } catch (err) {
      console.error('Anonymous sign-in error:', err);
      setAuthError(formatFriendlyFirebaseError(err));
      setAuthReady(true);
      setReportsLoading(false);
    }
  }, []);

  // Startup connection check + silent anonymous sign-in (no login screen)
  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        setUpvotedIds(loadUpvotedIds(firebaseUser.uid));
        setAuthError('');
        setAuthReady(true);
      } else {
        void attemptAnonymousSignIn();
      }
    });
    return unsubscribe;
  }, [attemptAnonymousSignIn]);

  // Live Firestore reports listener
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    setReportsLoading(true);
    const reportsPath = 'reports';
    const liveQuery = query(
      collection(db, reportsPath),
      where('status', 'in', ['Pending', 'Jaari', 'Hal Shuda']),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      liveQuery,
      (snapshot) => {
        const items: WaterReport[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          items.push({
            id: docSnap.id,
            problemType: data.problemType,
            area: data.area,
            landmark: typeof data.landmark === 'string' ? data.landmark : undefined,
            description:
              typeof data.description === 'string' ? data.description : undefined,
            photoDataUrl:
              typeof data.photoDataUrl === 'string' ? data.photoDataUrl : undefined,
            photoSizeKb:
              typeof data.photoSizeKb === 'number' ? data.photoSizeKb : undefined,
            lat: Number(data.lat),
            lng: Number(data.lng),
            locationSource: data.locationSource || 'manual',
            status: data.status || 'Pending',
            ownerUid: String(data.ownerUid || ''),
            upvoteCount:
              typeof data.upvoteCount === 'number' ? data.upvoteCount : 0,
            createdAt: timestampToIso(data.createdAt),
            updatedAt: timestampToIso(data.updatedAt),
          });
        });

        // Sort newest first client-side (avoids composite index requirement)
        items.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setReports(items);
        setReportsLoading(false);
      },
      (error) => {
        setReportsLoading(false);
        setBanner({ type: 'error', text: formatFriendlyFirebaseError(error) });
        try {
          handleFirestoreError(error, OperationType.LIST, reportsPath);
        } catch {
          // Structured error already logged for diagnostics; keep UI alive with friendly banner
        }
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab]);

  const myReportCount = useMemo(() => {
    if (!uid) return 0;
    return reports.filter((r) => r.ownerUid === uid).length;
  }, [reports, uid]);

  const markUpvotedLocally = useCallback(
    (reportId: string) => {
      if (!uid) return;
      setUpvotedIds((prev) => {
        const next = new Set(prev);
        next.add(reportId);
        saveUpvotedIds(uid, next);
        return next;
      });
    },
    [uid]
  );

  const handleSubmitReport = useCallback(
    async (
      draft: NewReportDraft
    ): Promise<{ ok: boolean; error?: string; report?: WaterReport }> => {
      if (!uid) {
        return {
          ok: false,
          error:
            authError ||
            'Connection abhi tayyar ho raha hai. Ek second baad dobara koshish karein.',
        };
      }

      const reportId = `rpt_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const docPath = `reports/${reportId}`;

      // Build payload strictly adhering to firebase-blueprint.json (no undefined fields)
      const payload: Record<string, unknown> = {
        problemType: draft.problemType,
        area: draft.area.slice(0, 80),
        lat: draft.lat,
        lng: draft.lng,
        locationSource: draft.locationSource,
        status: 'Pending',
        ownerUid: uid,
        upvoteCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (draft.landmark) {
        payload.landmark = draft.landmark.slice(0, 120);
      }
      if (draft.description) {
        payload.description = draft.description.slice(0, 300);
      }
      if (draft.photoDataUrl) {
        payload.photoDataUrl = draft.photoDataUrl;
        payload.photoSizeKb = Math.min(200, Math.max(1, draft.photoSizeKb ?? 1));
      }

      try {
        await setDoc(doc(db, 'reports', reportId), payload);
        const nowIso = new Date().toISOString();
        const created: WaterReport = {
          id: reportId,
          problemType: draft.problemType,
          area: draft.area.slice(0, 80),
          landmark: draft.landmark ? draft.landmark.slice(0, 120) : undefined,
          description: draft.description
            ? draft.description.slice(0, 300)
            : undefined,
          photoDataUrl: draft.photoDataUrl,
          photoSizeKb: draft.photoSizeKb,
          lat: draft.lat,
          lng: draft.lng,
          locationSource: draft.locationSource,
          status: 'Pending',
          ownerUid: uid,
          upvoteCount: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        setBanner(null);
        return { ok: true, report: created };
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, docPath);
        } catch {
          // logged
        }
        return { ok: false, error: formatFriendlyFirebaseError(err) };
      }
    },
    [uid, authError]
  );

  const handleDeleteReport = useCallback(
    async (reportId: string): Promise<void> => {
      if (!uid) {
        setBanner({
          type: 'error',
          text: authError || 'Authentication tayyar nahi hai.',
        });
        return;
      }
      const docPath = `reports/${reportId}`;
      try {
        await deleteDoc(doc(db, 'reports', reportId));
        setBanner({ type: 'success', text: 'Report delete ho gayi.' });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.DELETE, docPath);
        } catch {
          // logged
        }
        setBanner({ type: 'error', text: formatFriendlyFirebaseError(err) });
      }
    },
    [uid, authError]
  );

  const handleUpdateStatus = useCallback(
    async (reportId: string, status: ReportStatus): Promise<void> => {
      if (!uid) {
        setBanner({
          type: 'error',
          text: authError || 'Authentication tayyar nahi hai.',
        });
        return;
      }
      const docPath = `reports/${reportId}`;
      try {
        await updateDoc(doc(db, 'reports', reportId), {
          status,
          updatedAt: serverTimestamp(),
        });
        setBanner({
          type: 'success',
          text:
            status === 'Hal Shuda'
              ? 'Report "Hal Shuda" mark ho gayi.'
              : 'Report ka status "Jaari" ho gaya.',
        });
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, docPath);
        } catch {
          // logged
        }
        setBanner({ type: 'error', text: formatFriendlyFirebaseError(err) });
      }
    },
    [uid, authError]
  );

  const handleUpvoteReport = useCallback(
    async (report: WaterReport): Promise<void> => {
      if (!uid) {
        setBanner({
          type: 'error',
          text: authError || 'Authentication tayyar nahi hai.',
        });
        return;
      }
      if (report.ownerUid === uid) {
        setBanner({
          type: 'error',
          text: 'Aap apni hi report ko upvote nahi kar sakte.',
        });
        return;
      }
      if (report.status === 'Hal Shuda') {
        setBanner({
          type: 'error',
          text: 'Hal shuda report par upvote nahi ho sakta.',
        });
        return;
      }
      if (upvotedIds.has(report.id)) {
        setBanner({
          type: 'error',
          text: 'Aap is report ko pehle hi upvote kar chuke hain.',
        });
        return;
      }

      const batchPath = `reports/${report.id}/upvotes/${uid}`;
      try {
        const batch = writeBatch(db);
        const upvoteRef = doc(db, 'reports', report.id, 'upvotes', uid);
        const reportRef = doc(db, 'reports', report.id);

        batch.set(upvoteRef, {
          voterUid: uid,
          createdAt: serverTimestamp(),
        });
        batch.update(reportRef, {
          upvoteCount: increment(1),
          updatedAt: serverTimestamp(),
        });

        await batch.commit();
        markUpvotedLocally(report.id);
        setBanner({ type: 'success', text: 'Upvote darj ho gaya.' });
      } catch (err) {
        const raw = err instanceof Error ? err.message : String(err);
        if (
          raw.includes('permission-denied') ||
          raw.includes('Missing or insufficient permissions') ||
          raw.includes('already-exists')
        ) {
          markUpvotedLocally(report.id);
          setBanner({
            type: 'error',
            text: 'Aap is report ko pehle hi upvote kar chuke hain ya yeh band ho chuki hai.',
          });
        } else {
          setBanner({ type: 'error', text: formatFriendlyFirebaseError(err) });
        }
        try {
          handleFirestoreError(err, OperationType.WRITE, batchPath);
        } catch {
          // logged
        }
      }
    },
    [uid, authError, upvotedIds, markUpvotedLocally]
  );

  const handleGoToMap = useCallback((reportId?: string) => {
    setFocusReportId(reportId ?? null);
    setActiveTab('map');
  }, []);

  const handleStartReportAt = useCallback((location: DraftLocation) => {
    setDraftLocation(location);
    setActiveTab('report');
  }, []);

  const handleClearFocus = useCallback(() => {
    setFocusReportId(null);
  }, []);

  const handleClearDraftLocation = useCallback(() => {
    setDraftLocation(null);
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAF9] text-[#191C1C] flex flex-col">
      {/* Compact Sticky Top App Bar (56px) */}
      <header className="sticky top-0 z-30 h-14 bg-[#004549] text-white border-b border-[#0F5E63] px-4 sm:px-6 flex items-center">
        <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('report')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#8FD2D7] rounded-lg"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M12 2.5C12 2.5 5 10.4 5 15.2C5 19.066 8.134 22.2 12 22.2C15.866 22.2 19 19.066 19 15.2C19 10.4 12 2.5 12 2.5Z"
                fill="#8FD2D7"
              />
              <path
                d="M9.5 15.5C9.5 17.1 10.6 18.4 12.2 18.7"
                stroke="#004549"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight leading-none">
              AabRabt
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className="min-h-[38px] px-3 rounded-lg bg-[#0F5E63] text-white text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-[#177278] transition-colors cursor-pointer tabular-nums"
          >
            {myReportCount} Meri · {reports.length} Live
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-24">
        {!authReady && (
          <div className="mb-4 bg-[#CAE5E7]/60 border border-[#0F5E63]/30 text-[#142B2D] rounded-xl px-4 py-3 text-sm font-medium flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Karachi live reports se joda ja raha hai...</span>
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="mb-4 bg-[#FFEBEE] border border-[#C62828] text-[#8E0000] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
          >
            <div className="flex items-start gap-2.5 max-w-2xl">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-medium leading-relaxed">{authError}</span>
            </div>
            <button
              type="button"
              onClick={() => void attemptAnonymousSignIn()}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#C62828] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#8E0000] cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Dobara koshish
            </button>
          </div>
        )}

        {banner && (
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`mb-4 rounded-xl px-4 py-3 border text-sm font-medium flex items-center justify-between gap-3 ${
              banner.type === 'error'
                ? 'bg-[#FFEBEE] border-[#C62828] text-[#8E0000]'
                : 'bg-[#E6F4EA] border-[#1B7A3E] text-[#0F5127]'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              aria-label="Paigham band karein"
              onClick={() => setBanner(null)}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {activeTab === 'report' && (
          <ReportScreen
            authReady={authReady && Boolean(uid)}
            authError={authError}
            draftLocation={draftLocation}
            onClearDraftLocation={handleClearDraftLocation}
            onSubmitReport={handleSubmitReport}
            onGoToMap={handleGoToMap}
            onGoToReports={() => setActiveTab('reports')}
          />
        )}

        {activeTab === 'map' && (
          <MapScreen
            reports={reports}
            loading={reportsLoading}
            currentUid={uid}
            upvotedIds={upvotedIds}
            focusReportId={focusReportId}
            onClearFocus={handleClearFocus}
            onStartReportAt={handleStartReportAt}
            onUpvoteReport={handleUpvoteReport}
            onMarkSolved={(id) => handleUpdateStatus(id, 'Hal Shuda')}
            onDeleteReport={handleDeleteReport}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsScreen
            reports={reports}
            loading={reportsLoading}
            currentUid={uid}
            upvotedIds={upvotedIds}
            onDeleteReport={handleDeleteReport}
            onUpdateStatus={handleUpdateStatus}
            onUpvoteReport={handleUpvoteReport}
            onGoToMap={handleGoToMap}
            onGoToReport={() => setActiveTab('report')}
          />
        )}

        {activeTab === 'paani' && <PaaniScreen />}
      </main>

      {/* Fixed Bottom Navigation (64px) */}
      <nav
        aria-label="Bunyadi navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#BFC8C9] pb-safe"
      >
        <div className="max-w-5xl mx-auto grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#004549] font-semibold'
                    : 'text-[#3F4849] hover:text-[#004549] font-medium'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-full bg-[#004549]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`w-5 h-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`}
                  aria-hidden="true"
                />
                <span className="text-[11px] leading-none whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
