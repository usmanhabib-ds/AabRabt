import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Loader2,
  MapPinPlus,
  RotateCcw,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  KARACHI_CENTER,
  STATUS_LIST,
  STATUS_META,
  findNearestArea,
  formatRomanDate,
} from '../data/karachi';
import { DraftLocation, ReportStatus, WaterReport } from '../types';
import { ProblemIcon } from './ProblemIcon';

interface MapScreenProps {
  reports: WaterReport[];
  loading: boolean;
  currentUid: string | null;
  upvotedIds: Set<string>;
  focusReportId: string | null;
  onClearFocus: () => void;
  onStartReportAt: (location: DraftLocation) => void;
  onUpvoteReport: (report: WaterReport) => Promise<void>;
  onMarkSolved: (id: string) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
}

function createPinIcon(color: string, isDraft = false) {
  const size = isDraft ? 34 : 30;
  const innerCircle = `<circle cx="15" cy="14" r="${isDraft ? '5' : '4.5'}" fill="#FFFFFF" />`;

  return L.divIcon({
    className: 'aabrabt-pin',
    iconSize: [size, size + 8],
    iconAnchor: [size / 2, size + 6],
    popupAnchor: [0, -(size + 2)],
    html: `<svg width="${size}" height="${size + 8}" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M15 1C7.268 1 1 7.268 1 15C1 24.5 15 37 15 37C15 37 29 24.5 29 15C29 7.268 22.732 1 15 1Z" fill="${color}" stroke="#FFFFFF" stroke-width="2.2"/>
      ${innerCircle}
    </svg>`,
  });
}

function buildPopupElement(
  report: WaterReport,
  currentUid: string | null,
  hasUpvoted: boolean,
  onUpvote: (report: WaterReport) => Promise<void>,
  onMarkSolved: (id: string) => Promise<void>,
  onDelete: (id: string) => Promise<void>
): HTMLElement {
  const isOwner = Boolean(currentUid && report.ownerUid === currentUid);
  const isSolved = report.status === 'Hal Shuda';

  const container = document.createElement('div');
  container.className = 'bg-white text-[#191C1C]';

  if (report.photoDataUrl) {
    const img = document.createElement('img');
    img.src = report.photoDataUrl;
    img.alt = `${report.problemType} ki photo`;
    img.className = 'w-full h-28 object-cover block';
    container.appendChild(img);
  }

  const body = document.createElement('div');
  body.className = 'p-3 flex flex-col gap-1.5';

  const header = document.createElement('div');
  header.className = 'flex items-start justify-between gap-2';

  const title = document.createElement('strong');
  title.className = 'text-sm font-bold text-[#191C1C] leading-snug';
  title.textContent = report.problemType;

  const statusSpan = document.createElement('span');
  const meta = STATUS_META[report.status];
  statusSpan.className = `text-xs font-semibold shrink-0 ${meta.text}`;
  statusSpan.textContent = meta.label;

  header.appendChild(title);
  header.appendChild(statusSpan);
  body.appendChild(header);

  const area = document.createElement('div');
  area.className = 'text-xs font-semibold text-[#004549]';
  area.textContent = report.landmark
    ? `${report.area} · ${report.landmark}`
    : report.area;
  body.appendChild(area);

  if (report.description) {
    const desc = document.createElement('p');
    desc.className = 'text-xs text-[#3F4849] leading-relaxed m-0';
    desc.textContent = report.description;
    body.appendChild(desc);
  }

  const metaLine = document.createElement('div');
  metaLine.className =
    'text-[11px] font-mono text-[#3F4849] tabular-nums pt-0.5';
  metaLine.textContent = `${formatRomanDate(report.createdAt)} · ${report.upvoteCount} upvotes`;
  body.appendChild(metaLine);

  const actions = document.createElement('div');
  actions.className =
    'pt-2 mt-1 border-t border-[#ECEEEE] flex flex-wrap items-center justify-between gap-1.5';

  if (isOwner) {
    if (!isSolved) {
      const solveBtn = document.createElement('button');
      solveBtn.type = 'button';
      solveBtn.className =
        'text-xs font-semibold text-[#0F5127] px-2.5 py-1.5 rounded-lg bg-[#E6F4EA] hover:bg-[#cce8d5] cursor-pointer';
      solveBtn.textContent = 'Masla hal hua';
      solveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        solveBtn.disabled = true;
        void onMarkSolved(report.id);
      });
      actions.appendChild(solveBtn);
    } else {
      const doneText = document.createElement('span');
      doneText.className = 'text-[11px] font-semibold text-[#0F5127]';
      doneText.textContent = 'Aap ki report (Hal)';
      actions.appendChild(doneText);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className =
      'text-xs font-semibold text-[#8E0000] px-2.5 py-1.5 rounded-lg bg-[#FFEBEE] hover:bg-[#ffcdd2] cursor-pointer';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteBtn.disabled = true;
      void onDelete(report.id);
    });
    actions.appendChild(deleteBtn);
  } else {
    const upvoteBtn = document.createElement('button');
    upvoteBtn.type = 'button';
    const disabled = hasUpvoted || isSolved || !currentUid;
    upvoteBtn.disabled = disabled;
    upvoteBtn.className = disabled
      ? 'text-xs font-semibold text-[#3F4849] px-3 py-1.5 rounded-lg bg-[#ECEEEE] cursor-not-allowed'
      : 'text-xs font-semibold text-white px-3 py-1.5 rounded-lg bg-[#004549] hover:bg-[#0F5E63] cursor-pointer';
    upvoteBtn.textContent = hasUpvoted
      ? `Upvoted (${report.upvoteCount})`
      : isSolved
        ? `Band (${report.upvoteCount})`
        : `Upvote (${report.upvoteCount})`;
    upvoteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      upvoteBtn.disabled = true;
      void onUpvote(report);
    });
    actions.appendChild(upvoteBtn);
  }

  body.appendChild(actions);
  container.appendChild(body);
  return container;
}

export function MapScreen({
  reports,
  loading,
  currentUid,
  upvotedIds,
  focusReportId,
  onClearFocus,
  onStartReportAt,
  onUpvoteReport,
  onMarkSolved,
  onDeleteReport,
}: MapScreenProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<globalThis.Map<string, L.Marker>>(
    new globalThis.Map()
  );
  const draftMarkerRef = useRef<L.Marker | null>(null);

  const [statusFilter, setStatusFilter] = useState<'Sab' | ReportStatus>('Sab');
  const [draftPin, setDraftPin] = useState<DraftLocation | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMessage, setGpsMessage] = useState('');
  const [busyUpvoteId, setBusyUpvoteId] = useState<string | null>(null);

  const visibleReports = useMemo(() => {
    if (statusFilter === 'Sab') return reports;
    return reports.filter((r) => r.status === statusFilter);
  }, [reports, statusFilter]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: KARACHI_CENTER,
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;
    mapRef.current = map;

    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      const nearest = findNearestArea(lat, lng);
      setDraftPin({ lat, lng, area: nearest.name, source: 'map' });
      setGpsMessage('');
    });

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      markersByIdRef.current.clear();
      draftMarkerRef.current = null;
    };
  }, []);

  // Update report markers when reports or filter change
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();
    let focusedMarker: L.Marker | null = null;

    for (const report of visibleReports) {
      const color = STATUS_META[report.status].pin;
      const marker = L.marker([report.lat, report.lng], {
        icon: createPinIcon(color),
      });
      const popupNode = buildPopupElement(
        report,
        currentUid,
        upvotedIds.has(report.id),
        onUpvoteReport,
        onMarkSolved,
        onDeleteReport
      );
      marker.bindPopup(popupNode, { closeButton: true });
      marker.addTo(layer);
      markersByIdRef.current.set(report.id, marker);

      if (focusReportId && report.id === focusReportId) {
        focusedMarker = marker;
      }
    }

    if (focusedMarker) {
      const latLng = focusedMarker.getLatLng();
      map.flyTo(latLng, 15, { duration: 0.6 });
      window.setTimeout(() => {
        focusedMarker?.openPopup();
        onClearFocus();
      }, 350);
    }
  }, [
    visibleReports,
    currentUid,
    upvotedIds,
    focusReportId,
    onClearFocus,
    onUpvoteReport,
    onMarkSolved,
    onDeleteReport,
  ]);

  // Update draft pin marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (draftMarkerRef.current) {
      draftMarkerRef.current.remove();
      draftMarkerRef.current = null;
    }

    if (draftPin) {
      draftMarkerRef.current = L.marker([draftPin.lat, draftPin.lng], {
        icon: createPinIcon('#004549', true),
      }).addTo(map);
    }
  }, [draftPin]);

  const handleRecenter = () => {
    mapRef.current?.flyTo(KARACHI_CENTER, 12, { duration: 0.5 });
    setGpsMessage('');
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGpsMessage('Aap ke browser mein GPS available nahi hai.');
      return;
    }
    setGpsLoading(true);
    setGpsMessage('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        mapRef.current?.flyTo([lat, lng], 15, { duration: 0.6 });
        const nearest = findNearestArea(lat, lng);
        setDraftPin({ lat, lng, area: nearest.name, source: 'gps' });
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setGpsMessage(
          'GPS location nahi mili. Map par seedha tap kar ke jagah chunein.'
        );
      },
      { enableHighAccuracy: true, timeout: 9000 }
    );
  };

  const handleFocusFromList = (report: WaterReport) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo([report.lat, report.lng], 15, { duration: 0.5 });
    const marker = markersByIdRef.current.get(report.id);
    window.setTimeout(() => {
      marker?.openPopup();
    }, 300);
    mapContainerRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  const handleQuickUpvote = async (report: WaterReport) => {
    setBusyUpvoteId(report.id);
    try {
      await onUpvoteReport(report);
    } finally {
      setBusyUpvoteId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#191C1C]">
            Karachi Live Naqsha
          </h1>
          <p className="text-sm text-[#3F4849]">
            Live pins dekhein, upvote karein, ya map par tap kar ke nayi report shuru karein
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRecenter}
            className="min-h-[40px] px-3 rounded-xl bg-white border border-[#BFC8C9] text-xs font-semibold text-[#004549] inline-flex items-center gap-1.5 hover:bg-[#F2F4F4] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Karachi
          </button>
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={gpsLoading}
            className="min-h-[40px] px-3 rounded-xl bg-[#004549] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#0F5E63] disabled:opacity-70 cursor-pointer"
          >
            {gpsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            Meri Jagah
          </button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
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

        <span className="text-xs font-mono text-[#3F4849] tabular-nums">
          {loading
            ? 'Load ho raha hai...'
            : `${visibleReports.length} / ${reports.length} live pins · 24.86, 67.01`}
        </span>
      </div>

      {gpsMessage && (
        <p className="text-xs text-[#8E0000] bg-[#FFEBEE] border border-[#C62828]/40 rounded-xl px-3.5 py-2">
          {gpsMessage}
        </p>
      )}

      {/* Map Container */}
      <div className="relative bg-white border border-[#BFC8C9] rounded-2xl overflow-hidden">
        <div
          ref={mapContainerRef}
          className="w-full h-[380px] sm:h-[460px] lg:h-[500px]"
          aria-label="Karachi live reports ka OpenStreetMap naqsha"
        />

        {/* Draft Pin Action Bar */}
        {draftPin && (
          <div className="p-3 sm:p-4 bg-white border-t border-[#BFC8C9] flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#191C1C] truncate">
                {draftPin.area}
              </p>
              <p className="text-xs font-mono text-[#3F4849] tabular-nums">
                {draftPin.lat.toFixed(5)}, {draftPin.lng.toFixed(5)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDraftPin(null)}
                aria-label="Pin hatayein"
                className="min-h-[40px] w-10 rounded-xl border border-[#BFC8C9] text-[#3F4849] flex items-center justify-center hover:bg-[#F2F4F4] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onStartReportAt(draftPin)}
                className="min-h-[40px] px-4 rounded-xl bg-[#004549] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#0F5E63] cursor-pointer"
              >
                <MapPinPlus className="w-4 h-4" aria-hidden="true" />
                Yahan Report Karein
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Clean Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#3F4849] px-1">
        {STATUS_LIST.map((status) => (
          <div key={status} className="inline-flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full inline-block border border-white shadow-xs"
              style={{ backgroundColor: STATUS_META[status].pin }}
              aria-hidden="true"
            />
            <span>{status}</span>
          </div>
        ))}
        <div className="inline-flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full inline-block bg-[#004549] border border-white shadow-xs"
            aria-hidden="true"
          />
          <span>Chuni hui jagah</span>
        </div>
      </div>

      {/* Live Reports Quick List below Map for easy mobile upvoting */}
      {!loading && visibleReports.length === 0 ? (
        <div className="bg-[#F2F4F4] border border-[#BFC8C9] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#3F4849]">
            Abhi is filter mein koi live report nahi hai. Pehli shikayat darj karein ya map par tap karein.
          </p>
          <button
            type="button"
            onClick={() =>
              onStartReportAt({
                lat: KARACHI_CENTER[0],
                lng: KARACHI_CENTER[1],
                area: findNearestArea(KARACHI_CENTER[0], KARACHI_CENTER[1]).name,
                source: 'manual',
              })
            }
            className="min-h-[40px] px-4 rounded-xl bg-[#004549] text-white text-xs font-semibold hover:bg-[#0F5E63] cursor-pointer"
          >
            Report Karein
          </button>
        </div>
      ) : (
        visibleReports.length > 0 && (
          <section className="flex flex-col gap-2.5 pt-1">
            <h2 className="text-base font-bold text-[#191C1C]">
              Live Reports ({visibleReports.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {visibleReports.map((report) => {
                const isOwner = Boolean(
                  currentUid && report.ownerUid === currentUid
                );
                const hasUpvoted = upvotedIds.has(report.id);
                const isSolved = report.status === 'Hal Shuda';
                const statusMeta = STATUS_META[report.status];
                const canUpvote =
                  !isOwner && !hasUpvoted && !isSolved && Boolean(currentUid);

                return (
                  <article
                    key={report.id}
                    className="bg-white border border-[#BFC8C9] rounded-xl p-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => handleFocusFromList(report)}
                      className="min-w-0 flex-1 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#F2F4F4] text-[#004549] flex items-center justify-center shrink-0">
                        <ProblemIcon type={report.problemType} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#191C1C] truncate">
                            {report.problemType}
                          </span>
                          <span
                            className={`text-[11px] font-semibold shrink-0 ${statusMeta.text}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="text-xs text-[#3F4849] truncate">
                          {report.area}
                          {report.landmark ? ` · ${report.landmark}` : ''}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={!canUpvote || busyUpvoteId === report.id}
                      onClick={() => void handleQuickUpvote(report)}
                      aria-label={
                        isOwner
                          ? 'Aap ki apni report'
                          : hasUpvoted
                            ? 'Pehle hi upvote kar chuke hain'
                            : 'Report ko upvote karein'
                      }
                      className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 tabular-nums transition-colors ${
                        canUpvote
                          ? 'bg-[#004549] text-white hover:bg-[#0F5E63] cursor-pointer'
                          : hasUpvoted
                            ? 'bg-[#CAE5E7] text-[#142B2D] cursor-default'
                            : 'bg-[#ECEEEE] text-[#3F4849] cursor-default'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{report.upvoteCount}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        )
      )}
    </div>
  );
}
