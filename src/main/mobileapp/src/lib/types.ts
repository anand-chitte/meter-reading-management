export type AuthSession = {
  username: string;
  token: string;
  refreshToken: string;
};

export type WorkItem = {
  id: number;
  consumerNo: string;
  consumerName?: string | null;
  plotNo: string | null;
  divisionCode: string;
  areaName: string;
  areaId: number;
  areaCode: string;
  zoneCode: string;
  workYear: number;
  workMonth: number;
  previousReading: number | null;
  reading: number | null;
  remark: string | null;
  photoAvailable: boolean;
  photoCount: number;
  status: string;
};

export type ActiveWorkPage = {
  workYear: number | null;
  workMonth: number | null;
  content: WorkItem[];
  totalPages: number;
};

export type ActiveWorkPeriod = {
  year: number;
  month: number;
};

export type LocalWorkItem = {
  workItem: WorkItem;
  readingText: string;
  remarkText: string;
  photoUris: string[];
  syncStatus: 'pending' | 'synced';
};
