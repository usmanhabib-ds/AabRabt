export type ProblemType =
  | 'Nala'
  | 'Manhole'
  | 'Khara paani'
  | 'Paani nahi'
  | 'Ganda paani'
  | 'Leakage';

export type ReportStatus = 'Pending' | 'Jaari' | 'Hal Shuda';

export type TabId = 'report' | 'map' | 'reports' | 'paani';

export interface WaterReport {
  id: string;
  problemType: ProblemType;
  area: string;
  landmark?: string;
  description?: string;
  photoDataUrl?: string;
  photoSizeKb?: number;
  lat: number;
  lng: number;
  locationSource: 'gps' | 'manual' | 'map';
  status: ReportStatus;
  ownerUid: string;
  upvoteCount: number;
  createdAt: string; // ISO string converted from Firestore Timestamp
  updatedAt: string;
}

export interface NewReportDraft {
  problemType: ProblemType;
  area: string;
  landmark?: string;
  description?: string;
  photoDataUrl?: string;
  photoSizeKb?: number;
  lat: number;
  lng: number;
  locationSource: 'gps' | 'manual' | 'map';
}

export interface ProblemOption {
  id: ProblemType;
  label: string;
  subtitle: string;
}

export interface KarachiArea {
  name: string;
  lat: number;
  lng: number;
}

export interface TankerRate {
  gallons: number;
  priceRs: number;
  label: string;
  hint: string;
}

export interface DraftLocation {
  lat: number;
  lng: number;
  area: string;
  source: 'gps' | 'manual' | 'map';
}
