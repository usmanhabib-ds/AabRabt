import { KarachiArea, ProblemOption, ReportStatus, TankerRate } from '../types';

export const KARACHI_CENTER: [number, number] = [24.86, 67.01];

export const PROBLEM_OPTIONS: ProblemOption[] = [
  { id: 'Nala', label: 'Nala', subtitle: 'Band ya beh raha nala' },
  { id: 'Manhole', label: 'Manhole', subtitle: 'Khula ya toota dhakkan' },
  { id: 'Khara paani', label: 'Khara paani', subtitle: 'Barish ya gatar ka paani' },
  { id: 'Paani nahi', label: 'Paani nahi', subtitle: 'Line mein supply band' },
  { id: 'Ganda paani', label: 'Ganda paani', subtitle: 'Badboodar ya mila paani' },
  { id: 'Leakage', label: 'Leakage', subtitle: 'Pipe phatna ya risao' },
];

export const STATUS_META: Record<
  ReportStatus,
  { label: string; bg: string; border: string; text: string; pin: string }
> = {
  Pending: {
    label: 'Pending',
    bg: 'bg-[#FFEBEE]',
    border: 'border-[#C62828]',
    text: 'text-[#8E0000]',
    pin: '#C62828',
  },
  Jaari: {
    label: 'Jaari',
    bg: 'bg-[#FFF3CD]',
    border: 'border-[#9A5B00]',
    text: 'text-[#5C3800]',
    pin: '#EAB308',
  },
  'Hal Shuda': {
    label: 'Hal Shuda',
    bg: 'bg-[#E6F4EA]',
    border: 'border-[#1B7A3E]',
    text: 'text-[#0F5127]',
    pin: '#1B7A3E',
  },
};

export const STATUS_LIST: ReportStatus[] = ['Pending', 'Jaari', 'Hal Shuda'];

export const KARACHI_AREAS: KarachiArea[] = [
  { name: 'Saddar', lat: 24.8595, lng: 67.0229 },
  { name: 'Clifton', lat: 24.8138, lng: 67.03 },
  { name: 'DHA (Defence)', lat: 24.8043, lng: 67.0642 },
  { name: 'Lyari', lat: 24.8685, lng: 66.9941 },
  { name: 'PECHS', lat: 24.8691, lng: 67.0588 },
  { name: 'Bahadurabad', lat: 24.8819, lng: 67.0672 },
  { name: 'Gulshan-e-Iqbal', lat: 24.918, lng: 67.0971 },
  { name: 'Gulistan-e-Jauhar', lat: 24.9154, lng: 67.1319 },
  { name: 'North Nazimabad', lat: 24.9372, lng: 67.0416 },
  { name: 'Nazimabad', lat: 24.9107, lng: 67.0311 },
  { name: 'Federal B Area (FB Area)', lat: 24.9267, lng: 67.0637 },
  { name: 'Liaquatabad', lat: 24.9006, lng: 67.0468 },
  { name: 'Orangi Town', lat: 24.9462, lng: 66.9977 },
  { name: 'Baldia Town', lat: 24.9022, lng: 66.9565 },
  { name: 'SITE Area', lat: 24.9042, lng: 66.998 },
  { name: 'Kemari', lat: 24.8191, lng: 66.9794 },
  { name: 'Korangi', lat: 24.8384, lng: 67.1292 },
  { name: 'Landhi', lat: 24.8414, lng: 67.194 },
  { name: 'Shah Faisal Colony', lat: 24.8781, lng: 67.1525 },
  { name: 'Malir', lat: 24.8961, lng: 67.196 },
  { name: 'Model Colony', lat: 24.9004, lng: 67.1859 },
  { name: 'North Karachi', lat: 24.9746, lng: 67.0646 },
  { name: 'Surjani Town', lat: 25.0082, lng: 67.0619 },
  { name: 'Scheme 33', lat: 24.9519, lng: 67.1301 },
];

export const TANKER_RATES: TankerRate[] = [
  { gallons: 1000, priceRs: 1560, label: '1,000 gal', hint: 'Chhota ghar / aam zaroorat' },
  { gallons: 2000, priceRs: 2184, label: '2,000 gal', hint: 'Darmiyana ghar / 2 floors' },
  { gallons: 3000, priceRs: 2808, label: '3,000 gal', hint: 'Bara ghar / chhota plaza' },
  { gallons: 5000, priceRs: 3900, label: '5,000 gal', hint: 'Apartments / mushtarka tank' },
];

export function findNearestArea(lat: number, lng: number): KarachiArea {
  let nearest = KARACHI_AREAS[0];
  let bestDist = Infinity;
  for (const area of KARACHI_AREAS) {
    const dLat = area.lat - lat;
    const dLng = area.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < bestDist) {
      bestDist = dist;
      nearest = area;
    }
  }
  return nearest;
}

export function formatRomanDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.getDate();
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  let hours = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${day} ${month} ${year} · ${hours}:${mins} ${ampm}`;
}
