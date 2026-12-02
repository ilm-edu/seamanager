export type Gender = 'Male' | 'Female';
export type GenderViewFilter = 'All' | 'Male' | 'Female';
export type ProgramLocation = 'Stage' | 'Off Stage' | 'Sports';
export type ProgramType = 'Individual' | 'Group';
export type ProgramStatus = 'Pending' | 'In Progress' | 'Evaluated' | 'Published';
export type Grade = 'A+' | 'A' | 'B+' | 'B' | 'C' | 'D' | 'None';

export type MeeladNavTab =
  | 'dashboard'
  | 'teams'
  | 'categories'
  | 'students'
  | 'programs'
  | 'mark-entry'
  | 'results'
  | 'prelims'
  | 'schedule'
  | 'exports'
  | 'settings';

export interface FestCategory {
  id: string;
  name: string;
  gender: 'Male' | 'Female' | 'Mix';
  classes: number[];
  chestRange: {
    start: number;
    end: number;
  };
}

export interface FestTeam {
  id: string;
  name: string;
  code: string;
  color: string;
  bgGradient: string;
  description?: string;
  leaderName?: string;
  leaderPhone?: string;
  genderScope?: 'all' | 'male' | 'female';
}

export interface FestStudent {
  id: string;
  hubStudentId?: string;
  chestNo: number;
  name: string;
  gender: 'Male' | 'Female';
  categoryId: string;
  classNumber: number;
  teamId: string;
  phone?: string;
  parentName?: string;
  assignedProgramIds: string[];
}

export interface ProgramParticipant {
  studentId: string;
  chestNo: number;
  teamId: string;
  codeLetter?: string;
  isPrelimQualified?: boolean;
  prelimScore?: number;
  marks?: number;
  grade?: Grade;
  rank?: 1 | 2 | 3 | null;
  judgesScores?: Record<string, number>;
  remarks?: string;
  checkedInAt?: string;
  checkedInBy?: string;
}

export interface FestProgram {
  id: string;
  code: string;
  name: string;
  malayalamName?: string;
  categoryId: string;
  isGeneralOpen?: boolean;
  gender: 'Male' | 'Female' | 'Mix';
  location: ProgramLocation;
  type: ProgramType;
  status: ProgramStatus;
  hasPrelimRound?: boolean;
  prelimCompleted?: boolean;
  maxParticipantsPerTeam: number;
  durationMinutes: number;
  stageId?: string;
  scheduledTime?: string;
  participants: ProgramParticipant[];
  judgesAssigned: string[];
  publishedAt?: string;
}

export interface FestJudge {
  id: string;
  name: string;
  phone: string;
  specialization?: string;
  notes?: string;
}

export interface FestStage {
  id: string;
  name: string;
  type?: 'On Stage' | 'Off Stage';
  locationDetails?: string;
  description?: string;
  location?: string;
  currentProgramId?: string;
}

export interface PointSettings {
  firstPlace: number;
  secondPlace: number;
  thirdPlace: number;
  groupFirstPlace: number;
  groupSecondPlace: number;
  groupThirdPlace: number;
  generalFirstPlace: number;
  generalSecondPlace: number;
  generalThirdPlace: number;
  gradeAPlus: number;
  gradeA: number;
  gradeBPlus: number;
  gradeB: number;
  gradeC: number;
  gradeD: number;
  groupMultiplier: number;
}

export interface ParticipationLimits {
  enabled: boolean;
  defaultIndividualStage: number;
  defaultIndividualOffStage: number;
  defaultSports: number;
  defaultGeneral: number;
  defaultGroup: number;
  customRules: {
    id: string;
    categoryId?: string;
    gender?: 'Male' | 'Female';
    individualStage: number;
    individualOffStage: number;
    sports: number;
    general: number;
    group: number;
  }[];
}

export interface ClassAward {
  id: string;
  awardType: string;
  classStandard: string;
  winners: {
    place: 1 | 2 | 3;
    studentName: string;
    chestNo?: number;
    teamId?: string;
  }[];
  date: string;
}

export interface FinanceRecord {
  id: string;
  type: 'Income' | 'Expense';
  category: string;
  amount: number;
  description: string;
  date: string;
  recordedBy: string;
}

export interface EventInfo {
  eventName: string;
  madrasaName: string;
  tagline: string;
  eventDescription: string;
  location: string;
  venue: string;
  startDate: string;
  endDate: string;
  organizerName: string;
  contactNumber: string;
  logoUrl?: string;
}

export interface ExportHistoryLog {
  id: string;
  exportType: string;
  scope: string;
  createdAt: string;
  generatedBy: string;
  status: 'Completed' | 'Pending';
}

export interface MeeladFestCloudData {
  eventInfo: EventInfo;
  teams: FestTeam[];
  categories: FestCategory[];
  students: FestStudent[];
  programs: FestProgram[];
  judges: FestJudge[];
  stages: FestStage[];
  pointSettings: PointSettings;
  limits: ParticipationLimits;
  classAwards: ClassAward[];
  financeRecords: FinanceRecord[];
  exportLogs: ExportHistoryLog[];
  updatedAt: string;
}
