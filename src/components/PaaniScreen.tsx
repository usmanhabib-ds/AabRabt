import { useMemo, useState } from 'react';
import { CloudRain, Info, Minus, Plus, RotateCcw, Truck } from 'lucide-react';
import { TANKER_RATES } from '../data/karachi';

const DEFAULT_ROOF_SQFT = 1080; // 120 Gaz plot
const DEFAULT_RAIN_MM = 25;

const PLOT_PRESETS = [
  { label: '80 Gaz', sqft: 720 },
  { label: '120 Gaz', sqft: 1080 },
  { label: '240 Gaz', sqft: 2160 },
  { label: '400 Gaz', sqft: 3600 },
];

const RAIN_PRESETS = [
  { label: 'Halki (10mm)', mm: 10 },
  { label: 'Tez (25mm)', mm: 25 },
  { label: 'Bhari (50mm)', mm: 50 },
  { label: 'Toofani (100mm)', mm: 100 },
];

export function PaaniScreen() {
  const [selectedGallons, setSelectedGallons] = useState<number>(1000);
  const [tankerCount, setTankerCount] = useState<number>(1);

  const [roofSqFt, setRoofSqFt] = useState<number>(DEFAULT_ROOF_SQFT);
  const [rainMm, setRainMm] = useState<number>(DEFAULT_RAIN_MM);

  const selectedTanker = useMemo(
    () =>
      TANKER_RATES.find((t) => t.gallons === selectedGallons) || TANKER_RATES[0],
    [selectedGallons]
  );

  const totalTankerPrice = selectedTanker.priceRs * tankerCount;
  const totalTankerGallons = selectedTanker.gallons * tankerCount;

  // Exact formula: litres = roof sq ft x 0.0929 x rain mm x 0.8
  const harvestedLitres = useMemo(() => {
    const safeRoof = Math.max(0, Number.isFinite(roofSqFt) ? roofSqFt : 0);
    const safeRain = Math.max(0, Number.isFinite(rainMm) ? rainMm : 0);
    return safeRoof * 0.0929 * safeRain * 0.8;
  }, [roofSqFt, rainMm]);

  // 1 Imperial gallon = 4.54609 litres (standard in Pakistan/Karachi)
  const harvestedGallons = harvestedLitres / 4.54609;
  const estimatedTankers = harvestedGallons / 1000;
  const estimatedSavingRs = Math.round(estimatedTankers * 1560);

  const handleResetCalc = () => {
    setRoofSqFt(DEFAULT_ROOF_SQFT);
    setRainMm(DEFAULT_RAIN_MM);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-[#191C1C]">Paani Aur Tanker</h1>
        <p className="text-sm text-[#3F4849]">
          Tanker ke sarkari rates aur barish ke paani ka hisab lagayein
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* KWSC Tanker Rates */}
        <section className="bg-white border border-[#BFC8C9] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#191C1C]">
                KWSC Tanker Rates
              </h2>
              <p className="text-xs text-[#3F4849] mt-0.5">
                Rate dekhne aur total hisab ke liye size par tap karein
              </p>
            </div>
            <Truck className="w-5 h-5 text-[#004549] shrink-0 mt-0.5" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TANKER_RATES.map((rate) => {
              const active = selectedGallons === rate.gallons;
              const per1000 = Math.round((rate.priceRs / rate.gallons) * 1000);
              return (
                <button
                  key={rate.gallons}
                  type="button"
                  onClick={() => setSelectedGallons(rate.gallons)}
                  aria-pressed={active}
                  className={`min-h-[88px] p-3.5 rounded-xl border text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#004549] border-[#004549] text-white'
                      : 'bg-[#F8FAF9] border-[#BFC8C9] text-[#191C1C] hover:bg-[#CAE5E7]/40 hover:border-[#0F5E63]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2 w-full">
                    <span className="text-base font-bold">{rate.label}</span>
                    <span
                      className={`font-mono text-base font-semibold tabular-nums ${
                        active ? 'text-[#8FD2D7]' : 'text-[#004549]'
                      }`}
                    >
                      Rs {rate.priceRs.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={active ? 'text-[#CAE5E7]' : 'text-[#3F4849]'}>
                      {rate.hint}
                    </span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${
                        active ? 'text-[#CAE5E7]' : 'text-[#3F4849]'
                      }`}
                    >
                      Rs {per1000}/1k
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quantity estimator */}
          <div className="bg-[#F2F4F4] border border-[#BFC8C9] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-[#3F4849]">
                Andazan total ({tankerCount} × {selectedTanker.label})
              </span>
              <span className="font-display text-2xl font-bold text-[#004549] tabular-nums">
                Rs {totalTankerPrice.toLocaleString()}
              </span>
              <span className="text-xs font-mono text-[#3F4849] tabular-nums">
                {totalTankerGallons.toLocaleString()} gallons
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Tanker kam karein"
                onClick={() => setTankerCount((c) => Math.max(1, c - 1))}
                disabled={tankerCount <= 1}
                className="w-11 h-11 rounded-xl bg-white border border-[#BFC8C9] text-[#004549] flex items-center justify-center hover:bg-[#CAE5E7]/40 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="w-8 text-center font-mono text-base font-semibold text-[#191C1C] tabular-nums">
                {tankerCount}
              </span>
              <button
                type="button"
                aria-label="Tanker barhayein"
                onClick={() => setTankerCount((c) => Math.min(10, c + 1))}
                disabled={tankerCount >= 10}
                className="w-11 h-11 rounded-xl bg-white border border-[#BFC8C9] text-[#004549] flex items-center justify-center hover:bg-[#CAE5E7]/40 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Required confirmation note */}
          <div className="bg-[#FFF3CD] border border-[#9A5B00] text-[#5C3800] rounded-xl px-3.5 py-3 flex items-start gap-2.5 text-sm">
            <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="font-semibold">KWSC app mein confirm karein.</strong>
              <span className="block text-xs mt-0.5">
                Yeh aam rates maloomat ke liye hain; ilaqay aur distance ke mutabiq final qimat tabdeel ho sakti hai.
              </span>
            </div>
          </div>
        </section>

        {/* Rainwater Harvesting Calculator */}
        <section className="bg-white border border-[#BFC8C9] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#191C1C]">
                Barish Ka Paani Calculator
              </h2>
              <p className="text-xs text-[#3F4849] mt-0.5">
                Chhat se kitna barish ka paani jama ho sakta hai?
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetCalc}
              className="min-h-[38px] px-3 rounded-lg bg-[#ECEEEE] text-[#191C1C] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#DBE4E5] cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>

          {/* Result Hero Card */}
          <div className="bg-[#004549] text-white rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#8FD2D7]">
                Andazan jama shuda paani
              </span>
              <CloudRain className="w-5 h-5 text-[#8FD2D7]" aria-hidden="true" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold tabular-nums leading-none">
                {Math.round(harvestedLitres).toLocaleString()}
              </span>
              <span className="text-base font-semibold text-[#CAE5E7]">
                litres
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#0F5E63] text-xs">
              <div>
                <span className="block text-[#8FD2D7]">Gallons</span>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {Math.round(harvestedGallons).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="block text-[#8FD2D7]">1k Tanker</span>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {estimatedTankers.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="block text-[#8FD2D7]">Bachat</span>
                <span className="font-mono text-sm font-semibold tabular-nums">
                  Rs {estimatedSavingRs.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Roof Area Input */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="roof-sqft"
                className="text-sm font-semibold text-[#191C1C]"
              >
                Chhat ka area (sq ft)
              </label>
              <span className="font-mono text-xs text-[#3F4849] tabular-nums">
                ≈ {Math.round(roofSqFt / 9)} Gaz
              </span>
            </div>

            <input
              id="roof-sqft"
              type="number"
              min={0}
              max={50000}
              step={10}
              value={roofSqFt || ''}
              onChange={(e) => setRoofSqFt(Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#BFC8C9] bg-[#F8FAF9] font-mono text-sm text-[#191C1C] tabular-nums focus:outline-none focus:border-[#004549]"
            />

            <input
              type="range"
              aria-label="Chhat ka area slider"
              min={200}
              max={5000}
              step={45}
              value={Math.min(5000, Math.max(200, roofSqFt || 0))}
              onChange={(e) => setRoofSqFt(Number(e.target.value))}
              className="w-full h-2 rounded-full cursor-pointer"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PLOT_PRESETS.map((p) => {
                const active = roofSqFt === p.sqft;
                return (
                  <button
                    key={p.sqft}
                    type="button"
                    onClick={() => setRoofSqFt(p.sqft)}
                    className={`min-h-[38px] px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#CAE5E7] border-[#004549] text-[#004549]'
                        : 'bg-[#F8FAF9] border-[#BFC8C9] text-[#3F4849] hover:text-[#191C1C]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Rainfall Input */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="rain-mm"
                className="text-sm font-semibold text-[#191C1C]"
              >
                Barish (mm)
              </label>
              <span className="font-mono text-xs text-[#3F4849] tabular-nums">
                {rainMm || 0} mm
              </span>
            </div>

            <input
              id="rain-mm"
              type="number"
              min={0}
              max={500}
              step={1}
              value={rainMm || ''}
              onChange={(e) => setRainMm(Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#BFC8C9] bg-[#F8FAF9] font-mono text-sm text-[#191C1C] tabular-nums focus:outline-none focus:border-[#004549]"
            />

            <input
              type="range"
              aria-label="Barish ki miqdar slider"
              min={1}
              max={150}
              step={1}
              value={Math.min(150, Math.max(1, rainMm || 0))}
              onChange={(e) => setRainMm(Number(e.target.value))}
              className="w-full h-2 rounded-full cursor-pointer"
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {RAIN_PRESETS.map((r) => {
                const active = rainMm === r.mm;
                return (
                  <button
                    key={r.mm}
                    type="button"
                    onClick={() => setRainMm(r.mm)}
                    className={`min-h-[38px] px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#CAE5E7] border-[#004549] text-[#004549]'
                        : 'bg-[#F8FAF9] border-[#BFC8C9] text-[#3F4849] hover:text-[#191C1C]'
                    }`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exact formula shown transparently */}
          <div className="bg-[#F2F4F4] border border-[#BFC8C9] rounded-xl px-3.5 py-2.5 text-xs text-[#3F4849]">
            <span className="font-semibold text-[#191C1C]">Formula:</span>{' '}
            <span className="font-mono tabular-nums">
              {roofSqFt || 0} sq ft × 0.0929 × {rainMm || 0} mm × 0.8 ={' '}
              <strong className="text-[#004549]">
                {harvestedLitres.toFixed(1)} L
              </strong>
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
