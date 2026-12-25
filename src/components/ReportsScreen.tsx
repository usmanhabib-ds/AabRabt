import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FilePlus2,
  Loader2,
  MapPin,
  Search,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { STATUS_LIST, STATUS_META, formatRomanDate } from '../data/karachi';
import { ReportStatus, WaterReport } from '../types';
import { ProblemIcon } from './ProblemIcon';

interface ReportsScreenProps {
  reports: WaterReport[];
  loading: boolean;
  currentUid: string | null;
  upvotedIds: Set<string>;
  onDeleteReport: (id: string) => Promise<void>;
  onUpdateStatus: (id: string, status: ReportStatus) => Promise<void>;
  onUpvoteReport: (report: WaterReport) => Promise<void>;
  onGoToMap: (reportId: string) => void;
  onGoToReport: () => void;
}

export function ReportsScreen({
  reports,
  loading,
  currentUid,
  upvotedIds,
  onDeleteReport,
  onUpdateStatus,
  onUpvoteReport,
  onGoToMap,
  onGoToReport,
}: ReportsScreenProps) {
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [statusFilter, setStatusFilter] = useState<'Sab' | ReportStatus>('Sab');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{
    src: string;
    title: string;
  } | null>(null);

  const scopedReports = useMemo(() => {
    if (scope === 'mine') {
      if (!currentUid) return [];
      return reports.filter((r) => r.ownerUid === currentUid);
    }
    return reports;
  }, [reports, scope, currentUid]);

  const counts = useMemo(() => {
    const result = { Pending: 0, Jaari: 0, 'Hal Shuda': 0 };
    for (const r of scopedReports) {
      result[r.status] += 1;
    }
    return result;
  }, [scopedReports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedReports.filter((r) => {
      const statusOk = statusFilter === 'Sab' || r.status === statusFilter;
      if (!statusOk) return false;
      if (!q) return true;
      return (
        r.area.toLowerCase().includes(q) ||
        r.problemType.toLowerCase().includes(q) ||
        (r.landmark && r.landmark.toLowerCase().includes(q)) ||
        (r.description && r.description.toLowerCase().includes(q))
      );
    });
  }, [scopedReports, statusFilter, searchQuery]);

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-[#191C1C]">
            {scope === 'mine' ? 'Meri Reports' : 'Saari Live Reports'}
          </h1>
          <p className="text-sm text-[#3F4849]">
            {scope === 'mine'
              ? 'Sirf aap ki reports — inhein "Masla hal hua" mark ya delete karein'
              : 'Karachi bhar ke shehrion ki reports — doosron ke masail par upvote karein'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#ECEEEE] rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => {
              setScope('mine');
              setStatusFilter('Sab');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              scope === 'mine'
                ? 'bg-white text-[#004549] shadow-xs'
                : 'text-[#3F4849] hover:text-[#191C1C]'
            }`}
          >
            Meri Reports
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setStatusFilter('Sab');
            }}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              scope === 'all'
                ? 'bg-white text-[#004549] shadow-xs'
                : 'text-[#3F4849] hover:text-[#191C1C]'
            }`}
          >
            Saari ({reports.length})
          </button>
        </div>
      </div>

      {/* Top KPI Counts matching design attachment (Red / Yellow / Green) */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {STATUS_LIST.map((status) => {
          const meta = STATUS_META[status];
          const isSelected = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === status ? 'Sab' : status))
              }
              aria-pressed={isSelected}
              className={`${meta.bg} border ${meta.border} rounded-2xl p-3 sm:p-4 text-left flex flex-col gap-1 transition-transform active:scale-[0.98] cursor-pointer ${
                isSelected ? 'ring-2 ring-[#004549] ring-offset-2' : ''
              }`}
            >
              <span className={`text-xs font-semibold ${meta.text}`}>
                {meta.label}
              </span>
              <span
                className={`font-display text-2xl sm:text-3xl font-bold ${meta.text} tabular-nums leading-none`}
              >
                {counts[status]}
              </span>
            </button>
          );
        })}
      </section>

      {/* Search + Filter Controls */}
      {scopedReports.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#3F4849] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ilaqa ya masla talash karein..."
              className="w-full min-h-[44px] pl-10 pr-9 rounded-xl border border-[#BFC8C9] bg-white text-sm text-[#191C1C] focus:outline-none focus:border-[#004549]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Search saaf karein"
                onClick={() => setSearchQuery('')}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[#3F4849] hover:text-[#191C1C] absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#ECEEEE] rounded-xl overflow-x-auto">
            {(['Sab', ...STATUS_LIST] as const).map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#004549] shadow-xs'
                      : 'text-[#3F4849] hover:text-[#191C1C]'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Loading / List / Empty State */}
      {loading ? (
        <div className="bg-white border border-[#BFC8C9] rounded-2xl p-8 flex items-center justify-center gap-2.5 text-sm text-[#004549]">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          <span>Reports load ho rahi hain...</span>
        </div>
      ) : scopedReports.length === 0 ? (
        <div className="bg-white border border-[#BFC8C9] rounded-2xl p-8 flex flex-col items-center text-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#CAE5E7] text-[#004549] flex items-center justify-center">
            <FilePlus2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-sm">
            <h2 className="text-lg font-bold text-[#191C1C]">
              {scope === 'mine'
                ? 'Aap ki abhi koi report nahi hai'
                : 'Abhi koi live report nahi hai'}
            </h2>
            <p className="text-sm text-[#3F4849]">
              {scope === 'mine'
                ? 'Apne ilaqay ki pehli shikayat darj karein, ya "Saari" tab mein doosron ki reports dekhein.'
                : 'Karachi mein paani ya nala ka masla report kar ke shuru karein.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onGoToReport}
              className="min-h-[46px] px-6 rounded-xl bg-[#004549] text-white text-sm font-semibold hover:bg-[#0F5E63] transition-colors cursor-pointer"
            >
              Pehli report karein
            </button>
            {scope === 'mine' && reports.length > 0 && (
              <button
                type="button"
                onClick={() => setScope('all')}
                className="min-h-[46px] px-5 rounded-xl bg-[#CAE5E7] text-[#142B2D] text-sm font-semibold hover:bg-[#b7dbde] transition-colors cursor-pointer"
              >
                Saari reports ({reports.length})
              </button>
            )}
          </div>
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="bg-white border border-[#BFC8C9] rounded-2xl p-6 text-center flex flex-col items-center gap-3">
          <p className="text-sm text-[#3F4849]">
            Is filter ya talash ke mutabiq koi report nahi mili.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('Sab');
              setSearchQuery('');
            }}
            className="min-h-[40px] px-4 rounded-xl bg-[#CAE5E7] text-[#142B2D] text-sm font-semibold cursor-pointer"
          >
            Saari reports dikhayein
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredReports.map((report) => {
            const meta = STATUS_META[report.status];
            const isOwner = Boolean(
              currentUid && report.ownerUid === currentUid
            );
            const isSolved = report.status === 'Hal Shuda';
            const hasUpvoted = upvotedIds.has(report.id);
            const isConfirming = confirmDeleteId === report.id;
            const isBusy = busyId === report.id;
            const canUpvote =
              !isOwner && !isSolved && !hasUpvoted && Boolean(currentUid);

            const sourceText =
              report.locationSource === 'gps'
                ? 'GPS'
                : report.locationSource === 'map'
                  ? 'Map Pin'
                  : 'Manual';

            return (
              <article
                key={report.id}
                className="bg-white border border-[#BFC8C9] rounded-2xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-start gap-3.5">
                  {report.photoDataUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxPhoto({
                          src: report.photoDataUrl!,
                          title: `${report.problemType} — ${report.area}`,
                        })
                      }
                      aria-label="Photo bari kar ke dekhein"
                      className="w-20 h-20 rounded-xl overflow-hidden border border-[#BFC8C9] shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      <img
                        src={report.photoDataUrl}
                        alt={`${report.problemType} - ${report.area}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-[#F2F4F4] border border-[#BFC8C9] text-[#004549] flex flex-col items-center justify-center gap-1 shrink-0">
                      <ProblemIcon type={report.problemType} className="w-6 h-6" />
                      <span className="text-[10px] font-medium text-[#3F4849]">
                        Photo nahi
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-bold text-[#191C1C] leading-snug">
                        {report.problemType}
                      </h2>
                      <span
                        className={`text-xs font-semibold shrink-0 ${meta.text}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#191C1C] truncate">
                      {report.area}
                      {report.landmark ? ` · ${report.landmark}` : ''}
                    </p>
                    <p className="text-xs text-[#3F4849] font-mono tabular-nums">
                      {formatRomanDate(report.createdAt)} · {sourceText} ·{' '}
                      {report.upvoteCount} upvotes
                    </p>
                    {report.description && (
                      <p className="text-sm text-[#3F4849] mt-1 line-clamp-2">
                        {report.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Controls row: strict ownership rules */}
                <div className="pt-2.5 border-t border-[#ECEEEE] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {isOwner ? (
                      <>
                        {!isSolved ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void runAction(report.id, () =>
                                onUpdateStatus(report.id, 'Hal Shuda')
                              )
                            }
                            className="min-h-[38px] px-3 rounded-lg bg-[#E6F4EA] border border-[#1B7A3E] text-[#0F5127] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#cce8d5] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            <CheckCircle2
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            Masla hal hua
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-[#0F5127]">
                            Hal ho chuki
                          </span>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={!canUpvote || isBusy}
                        onClick={() =>
                          void runAction(report.id, () =>
                            onUpvoteReport(report)
                          )
                        }
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 tabular-nums transition-colors ${
                          canUpvote
                            ? 'bg-[#004549] text-white hover:bg-[#0F5E63] cursor-pointer'
                            : hasUpvoted
                              ? 'bg-[#CAE5E7] text-[#142B2D] cursor-default'
                              : 'bg-[#ECEEEE] text-[#3F4849] cursor-default'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {hasUpvoted
                            ? `Upvoted (${report.upvoteCount})`
                            : isSolved
                              ? `Band (${report.upvoteCount})`
                              : `Upvote (${report.upvoteCount})`}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onGoToMap(report.id)}
                      className="min-h-[38px] px-3 rounded-lg bg-[#CAE5E7] text-[#142B2D] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#b7dbde] transition-colors cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      Map
                    </button>

                    {isOwner && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          setConfirmDeleteId((cur) =>
                            cur === report.id ? null : report.id
                          )
                        }
                        aria-label={`${report.problemType} report delete karein`}
                        className="min-h-[38px] px-3 rounded-lg bg-[#FFEBEE] text-[#8E0000] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#ffcdd2] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline delete confirmation (owner only) */}
                {isOwner && isConfirming && (
                  <div className="bg-[#FFEBEE] border border-[#C62828] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#8E0000]">
                      Kya yeh report delete karein?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[36px] px-3 rounded-lg bg-white border border-[#BFC8C9] text-xs font-semibold text-[#191C1C] cursor-pointer"
                      >
                        Nahi
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void runAction(report.id, async () => {
                            await onDeleteReport(report.id);
                            setConfirmDeleteId(null);
                          })
                        }
                        className="min-h-[36px] px-3 rounded-lg bg-[#C62828] text-white text-xs font-semibold hover:bg-[#8E0000] cursor-pointer"
                      >
                        Haan, delete karein
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.title}
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs p-4 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl overflow-hidden max-w-lg w-full flex flex-col"
          >
            <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-[#ECEEEE]">
              <span className="text-sm font-semibold text-[#191C1C] truncate">
                {lightboxPhoto.title}
              </span>
              <button
                type="button"
                aria-label="Band karein"
                onClick={() => setLightboxPhoto(null)}
                className="w-10 h-10 rounded-full hover:bg-[#F2F4F4] flex items-center justify-center text-[#191C1C] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <img
              src={lightboxPhoto.src}
              alt={lightboxPhoto.title}
              className="w-full max-h-[70vh] object-contain bg-[#111414]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
