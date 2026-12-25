import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  LocateFixed,
  MapPin,
  Trash2,
} from 'lucide-react';
import {
  KARACHI_AREAS,
  PROBLEM_OPTIONS,
  findNearestArea,
  formatRomanDate,
} from '../data/karachi';
import {
  DraftLocation,
  NewReportDraft,
  ProblemType,
  WaterReport,
} from '../types';
import { compressImageFile } from '../utils/imageCompress';
import { ProblemIcon } from './ProblemIcon';

interface ReportScreenProps {
  authReady: boolean;
  authError: string;
  draftLocation: DraftLocation | null;
  onClearDraftLocation: () => void;
  onSubmitReport: (
    draft: NewReportDraft
  ) => Promise<{ ok: boolean; error?: string; report?: WaterReport }>;
  onGoToMap: (focusReportId?: string) => void;
  onGoToReports: () => void;
}

export function ReportScreen({
  authReady,
  authError,
  draftLocation,
  onClearDraftLocation,
  onSubmitReport,
  onGoToMap,
  onGoToReports,
}: ReportScreenProps) {
  const [problemType, setProblemType] = useState<ProblemType | null>(null);
  const [locationMode, setLocationMode] = useState<'manual' | 'gps'>('manual');
  const [selectedArea, setSelectedArea] = useState<string>(KARACHI_AREAS[0].name);
  const [customArea, setCustomArea] = useState<string>('');
  const [useCustomArea, setUseCustomArea] = useState<boolean>(false);
  const [landmark, setLandmark] = useState<string>('');
  const [description, setDescription] = useState<string>('');

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [coordSource, setCoordSource] = useState<'manual' | 'gps' | 'map'>('manual');
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string>('');

  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoStats, setPhotoStats] = useState<{ orig: number; comp: number } | null>(
    null
  );
  const [photoLoading, setPhotoLoading] = useState<boolean>(false);
  const [photoError, setPhotoError] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [submittedReport, setSubmittedReport] = useState<WaterReport | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Sync location passed from Map tap
  useEffect(() => {
    if (draftLocation) {
      setCoords({ lat: draftLocation.lat, lng: draftLocation.lng });
      setCoordSource(draftLocation.source);
      setSelectedArea(draftLocation.area);
      setUseCustomArea(false);
      setCustomArea('');
      setLocationMode(draftLocation.source === 'gps' ? 'gps' : 'manual');
      setSubmittedReport(null);
      setGpsError('');
    }
  }, [draftLocation]);

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setGpsError('Aap ke browser mein GPS available nahi hai. Manual ilaqa chunein.');
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const nearest = findNearestArea(lat, lng);
        setCoords({ lat, lng });
        setCoordSource('gps');
        setSelectedArea(nearest.name);
        setUseCustomArea(false);
        setGpsLoading(false);
        setFormError('');
      },
      (err) => {
        setGpsLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'GPS ki ijazat nahi mili. Browser settings mein location allow karein ya manual ilaqa chunein.'
          );
        } else if (err.code === err.TIMEOUT) {
          setGpsError(
            'GPS signal nahi mila (timeout). Dobara koshish karein ya manual chunein.'
          );
        } else {
          setGpsError('Location hasil nahi ho saki. Manual ilaqa chun kar report bhejein.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoLoading(true);
    setPhotoError('');
    try {
      const result = await compressImageFile(file);
      setPhotoDataUrl(result.dataUrl);
      setPhotoStats({ orig: result.originalKb, comp: result.compressedKb });
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Photo compress nahi ho saki.'
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoDataUrl(undefined);
    setPhotoStats(null);
    setPhotoError('');
  };

  const handleResetForm = () => {
    setProblemType(null);
    setLandmark('');
    setDescription('');
    setPhotoDataUrl(undefined);
    setPhotoStats(null);
    setPhotoError('');
    setFormError('');
    setGpsError('');
    setSubmittedReport(null);
    if (draftLocation) {
      onClearDraftLocation();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!authReady) {
      setFormError(
        authError || 'Database se raabta ban raha hai. Chand seconds baad submit karein.'
      );
      return;
    }

    if (!problemType) {
      setFormError(
        'Meharbani farma kar maslay ki qism chunein (jaise Nala, Manhole ya Leakage).'
      );
      return;
    }

    const finalArea = (useCustomArea ? customArea.trim() : selectedArea).slice(0, 80);
    if (!finalArea) {
      setFormError('Meharbani farma kar apna ilaqa likhein ya list se chunein.');
      return;
    }

    let finalLat = 24.86;
    let finalLng = 67.01;
    let finalSource: 'manual' | 'gps' | 'map' = 'manual';

    if ((locationMode === 'gps' && coords) || coordSource === 'map') {
      if (coords) {
        finalLat = coords.lat;
        finalLng = coords.lng;
        finalSource = coordSource;
      }
    } else {
      const matched = KARACHI_AREAS.find((a) => a.name === selectedArea);
      if (matched) {
        finalLat = matched.lat;
        finalLng = matched.lng;
      } else if (coords) {
        finalLat = coords.lat;
        finalLng = coords.lng;
      }
      finalSource = 'manual';
    }

    const draft: NewReportDraft = {
      problemType,
      area: finalArea,
      landmark: landmark.trim().slice(0, 120) || undefined,
      description: description.trim().slice(0, 300) || undefined,
      photoDataUrl,
      photoSizeKb: photoStats?.comp,
      lat: finalLat,
      lng: finalLng,
      locationSource: finalSource,
    };

    setSubmitting(true);
    try {
      const result = await onSubmitReport(draft);
      if (!result.ok || !result.report) {
        setFormError(result.error || 'Report save nahi ho saki.');
        return;
      }
      setSubmittedReport(result.report);
      if (draftLocation) {
        onClearDraftLocation();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedReport) {
    return (
      <section className="max-w-xl mx-auto py-4">
        <div className="bg-white border border-[#1B7A3E] rounded-2xl p-6 flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-full bg-[#E6F4EA] text-[#1B7A3E] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F5127]">
                Report Live Ho Gayi
              </h1>
              <p className="text-sm text-[#3F4849] mt-1">
                Aap ki shikayat database mein save ho gayi hai aur ab sab phones par live dikh rahi hai.
              </p>
            </div>
          </div>

          <div className="bg-[#F2F4F4] border border-[#BFC8C9] rounded-xl p-4 flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-[#3F4849]">Masla</span>
              <span className="font-semibold text-[#191C1C]">
                {submittedReport.problemType}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#3F4849]">Ilaqa</span>
              <span className="font-semibold text-[#191C1C] text-right">
                {submittedReport.area}
                {submittedReport.landmark ? ` (${submittedReport.landmark})` : ''}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#3F4849]">Waqt</span>
              <span className="font-mono text-xs text-[#191C1C] tabular-nums">
                {formatRomanDate(submittedReport.createdAt)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#3F4849]">Status</span>
              <span className="font-semibold text-[#8E0000]">
                {submittedReport.status}
              </span>
            </div>
          </div>

          {submittedReport.photoDataUrl && (
            <img
              src={submittedReport.photoDataUrl}
              alt={`${submittedReport.problemType} ki photo`}
              className="w-full h-44 object-cover rounded-xl border border-[#BFC8C9]"
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onGoToMap(submittedReport.id)}
              className="min-h-[46px] px-4 rounded-xl bg-[#004549] text-white font-semibold text-sm hover:bg-[#0F5E63] transition-colors cursor-pointer"
            >
              Map par dekhein
            </button>
            <button
              type="button"
              onClick={onGoToReports}
              className="min-h-[46px] px-4 rounded-xl bg-[#CAE5E7] text-[#142B2D] font-semibold text-sm hover:bg-[#b7dbde] transition-colors cursor-pointer"
            >
              Meri Reports
            </button>
          </div>
          <button
            type="button"
            onClick={handleResetForm}
            className="min-h-[44px] px-4 rounded-xl border border-[#BFC8C9] text-[#004549] font-semibold text-sm hover:bg-[#F2F4F4] transition-colors cursor-pointer"
          >
            Nayi report darj karein
          </button>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-[#191C1C]">
          Shikayat Darj Karein
        </h1>
        <p className="text-sm text-[#3F4849]">
          Karachi mein paani ya nala ka masla report karein — sab shehrion ko map par live dikhega.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="bg-[#FFEBEE] border border-[#C62828] text-[#8E0000] rounded-xl p-3.5 text-sm font-medium"
        >
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Left Column: Problem Type + Location */}
        <div className="flex flex-col gap-5">
          {/* Problem Type */}
          <section className="bg-white border border-[#BFC8C9] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
            <div>
              <h2 className="text-base font-semibold text-[#191C1C]">
                1. Maslay ki qism chunein
              </h2>
              <p className="text-xs text-[#3F4849] mt-0.5">
                Jo masla aap ke ilaqay mein hai us par tap karein
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {PROBLEM_OPTIONS.map((opt) => {
                const active = problemType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setProblemType(opt.id);
                      setFormError('');
                    }}
                    aria-pressed={active}
                    className={`min-h-[82px] p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#004549] border-[#004549] text-white'
                        : 'bg-[#F8FAF9] border-[#BFC8C9] text-[#191C1C] hover:bg-[#CAE5E7]/40 hover:border-[#0F5E63]'
                    }`}
                  >
                    <ProblemIcon
                      type={opt.id}
                      className={`w-5 h-5 ${active ? 'text-[#8FD2D7]' : 'text-[#004549]'}`}
                    />
                    <div>
                      <span className="block text-sm font-semibold leading-tight">
                        {opt.label}
                      </span>
                      <span
                        className={`block text-[11px] leading-snug mt-0.5 ${
                          active ? 'text-[#CAE5E7]' : 'text-[#3F4849]'
                        }`}
                      >
                        {opt.subtitle}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Location */}
          <section className="bg-white border border-[#BFC8C9] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#191C1C]">
                2. Ilaqa aur location
              </h2>
              {coordSource === 'map' && coords && (
                <button
                  type="button"
                  onClick={() => {
                    setCoordSource('manual');
                    setCoords(null);
                    onClearDraftLocation();
                  }}
                  className="text-xs font-semibold text-[#004549] underline cursor-pointer"
                >
                  Map pin hatayein
                </button>
              )}
            </div>

            {coordSource === 'map' && coords && (
              <div className="bg-[#CAE5E7]/50 border border-[#0F5E63]/30 rounded-xl px-3.5 py-2.5 text-xs text-[#142B2D] flex items-center gap-2">
                <MapPin className="w-4 h-4 shrink-0 text-[#004549]" aria-hidden="true" />
                <span>
                  Map se chuni hui jagah:{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                  </span>
                </span>
              </div>
            )}

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#ECEEEE] rounded-xl">
              <button
                type="button"
                onClick={() => setLocationMode('manual')}
                className={`min-h-[40px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  locationMode === 'manual'
                    ? 'bg-white text-[#004549] shadow-xs'
                    : 'text-[#3F4849] hover:text-[#191C1C]'
                }`}
              >
                Manual Ilaqa
              </button>
              <button
                type="button"
                onClick={() => setLocationMode('gps')}
                className={`min-h-[40px] px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  locationMode === 'gps'
                    ? 'bg-white text-[#004549] shadow-xs'
                    : 'text-[#3F4849] hover:text-[#191C1C]'
                }`}
              >
                GPS Location
              </button>
            </div>

            {locationMode === 'gps' && (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleGetGps}
                  disabled={gpsLoading}
                  className="min-h-[46px] px-4 rounded-xl bg-[#0F5E63] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#004549] disabled:opacity-70 transition-colors cursor-pointer"
                >
                  {gpsLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Location talash ho rahi hai...</span>
                    </>
                  ) : (
                    <>
                      <LocateFixed className="w-4 h-4" aria-hidden="true" />
                      <span>GPS se location lein</span>
                    </>
                  )}
                </button>

                {gpsError && (
                  <p className="text-xs text-[#8E0000] bg-[#FFEBEE] border border-[#C62828]/40 rounded-lg px-3 py-2">
                    {gpsError}
                  </p>
                )}

                {coords && coordSource === 'gps' && (
                  <div className="bg-[#E6F4EA] border border-[#1B7A3E]/40 rounded-xl px-3.5 py-2.5 text-xs text-[#0F5127]">
                    <span className="font-semibold">Location mil gayi:</span>{' '}
                    <span className="font-mono tabular-nums">
                      {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                    </span>
                    <span className="block mt-0.5">
                      Qareebi ilaqa: <strong>{selectedArea}</strong>
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Area Selection */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="area-select"
                  className="text-sm font-semibold text-[#191C1C]"
                >
                  Ilaqa / Town
                </label>
                <button
                  type="button"
                  onClick={() => setUseCustomArea((v) => !v)}
                  className="text-xs font-semibold text-[#004549] underline cursor-pointer"
                >
                  {useCustomArea ? 'List se chunein' : 'Apna ilaqa likhein'}
                </button>
              </div>

              {useCustomArea ? (
                <input
                  id="area-select"
                  type="text"
                  maxLength={80}
                  value={customArea}
                  onChange={(e) => {
                    setCustomArea(e.target.value);
                    setFormError('');
                  }}
                  placeholder="Maslan: Mehmoodabad, Sector 11-B, Qasba Colony"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#BFC8C9] bg-[#F8FAF9] text-sm text-[#191C1C] focus:outline-none focus:border-[#004549] focus:ring-2 focus:ring-[#004549]/20"
                />
              ) : (
                <select
                  id="area-select"
                  value={selectedArea}
                  onChange={(e) => {
                    setSelectedArea(e.target.value);
                    if (coordSource === 'manual') {
                      setCoords(null);
                    }
                    setFormError('');
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#BFC8C9] bg-[#F8FAF9] text-sm text-[#191C1C] focus:outline-none focus:border-[#004549] focus:ring-2 focus:ring-[#004549]/20"
                >
                  {KARACHI_AREAS.map((area) => (
                    <option key={area.name} value={area.name}>
                      {area.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="landmark-input"
                className="text-sm font-semibold text-[#191C1C]"
              >
                Gali / Block / Nishani{' '}
                <span className="font-normal text-[#3F4849]">(ikhtiyari)</span>
              </label>
              <input
                id="landmark-input"
                type="text"
                maxLength={120}
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Maslan: Block 7, Bilal Masjid ke qareeb"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#BFC8C9] bg-[#F8FAF9] text-sm text-[#191C1C] focus:outline-none focus:border-[#004549] focus:ring-2 focus:ring-[#004549]/20"
              />
            </div>
          </section>
        </div>

        {/* Right Column: Photo + Details + Submit */}
        <div className="flex flex-col gap-5">
          {/* Photo */}
          <section className="bg-white border border-[#BFC8C9] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
            <div>
              <h2 className="text-base font-semibold text-[#191C1C]">
                3. Photo lagayein{' '}
                <span className="font-normal text-[#3F4849]">(ikhtiyari)</span>
              </h2>
              <p className="text-xs text-[#3F4849] mt-0.5">
                Photo 200 KB se chhoti (compressed) ho kar report ke saath save hogi
              </p>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />

            {photoLoading ? (
              <div className="min-h-[140px] rounded-xl border border-dashed border-[#0F5E63] bg-[#F2F4F4] flex flex-col items-center justify-center gap-2 text-sm text-[#004549]">
                <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                <span>Photo compress ho rahi hai (200 KB se kam)...</span>
              </div>
            ) : photoDataUrl ? (
              <div className="flex flex-col gap-2.5">
                <img
                  src={photoDataUrl}
                  alt="Chuni hui shikayat ki photo"
                  className="w-full h-52 object-cover rounded-xl border border-[#BFC8C9]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#3F4849]">
                  {photoStats && (
                    <span className="font-mono tabular-nums text-[#0F5127] font-semibold">
                      {photoStats.comp} KB / 200 KB max (pehle {photoStats.orig} KB)
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="min-h-[36px] px-3 rounded-lg bg-[#ECEEEE] text-[#191C1C] font-semibold hover:bg-[#DBE4E5] cursor-pointer"
                    >
                      Badlein
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="min-h-[36px] px-3 rounded-lg bg-[#FFEBEE] text-[#8E0000] font-semibold inline-flex items-center gap-1 hover:bg-[#ffcdd2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Hatayein
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[96px] p-3 rounded-xl border border-dashed border-[#0F5E63] bg-[#F8FAF9] text-[#004549] flex flex-col items-center justify-center gap-1.5 hover:bg-[#CAE5E7]/40 transition-colors cursor-pointer"
                >
                  <Camera className="w-6 h-6" aria-hidden="true" />
                  <span className="text-sm font-semibold">Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[96px] p-3 rounded-xl border border-dashed border-[#0F5E63] bg-[#F8FAF9] text-[#004549] flex flex-col items-center justify-center gap-1.5 hover:bg-[#CAE5E7]/40 transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-6 h-6" aria-hidden="true" />
                  <span className="text-sm font-semibold">Gallery</span>
                </button>
              </div>
            )}

            {photoError && (
              <p className="text-xs text-[#8E0000] bg-[#FFEBEE] border border-[#C62828]/40 rounded-lg px-3 py-2">
                {photoError}
              </p>
            )}
          </section>

          {/* Description */}
          <section className="bg-white border border-[#BFC8C9] rounded-2xl p-4 sm:p-5 flex flex-col gap-2">
            <label
              htmlFor="desc-input"
              className="text-base font-semibold text-[#191C1C]"
            >
              4. Mukhtasar tafseel{' '}
              <span className="font-normal text-sm text-[#3F4849]">(ikhtiyari)</span>
            </label>
            <textarea
              id="desc-input"
              rows={3}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Maslan: 3 din se nala band hai aur gatar ka paani road par beh raha hai."
              className="w-full p-3.5 rounded-xl border border-[#BFC8C9] bg-[#F8FAF9] text-sm text-[#191C1C] resize-none focus:outline-none focus:border-[#004549] focus:ring-2 focus:ring-[#004549]/20"
            />
            <span className="text-[11px] text-[#3F4849] text-right font-mono tabular-nums">
              {description.length}/300
            </span>
          </section>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting || !authReady}
            className="w-full min-h-[50px] px-5 rounded-xl bg-[#004549] text-white text-base font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0F5E63] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                <span>Bheja ja raha hai...</span>
              </>
            ) : (
              'Shikayat Darj Karein'
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
