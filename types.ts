export interface DataItem {
  [key: string]: string | number | boolean | null | undefined | any;
}

export interface Team {
  id: string;
  name: string;
  logo?: string; // Base64 or Emoji
  createdAt: string;
}

export interface OpponentTeam {
  id: string;
  name: string;
  logo?: string; // Base64 string
  teamId: string; // Data Isolation
}

// New Interface for isolated simple assets
export interface TeamAsset {
  id: string;
  name: string;
  teamId: string;
  sortOrder?: number; // Added for sorting
  result?: string;    // New: Season result or achievement
}

export type PlayerStatus = '正常' | '伤停' | '已离队';

export interface InjuryRecord {
  id?: string;
  info: string;    // 伤病信息
  period: string;  // 伤病时间段
}

export interface PlayerProfile {
  name: string;
  number?: string;
  position?: string;
  avatar?: string; // Base64 string for profile picture
  teamId?: string; // Data Isolation
  birthday?: string; // New: Birthday for age calculation (YYYY-MM-DD)
  status?: PlayerStatus; // New: Player status
  injuryInfo?: string;   // 伤病信息
  injuryPeriod?: string; // 伤病时间段
  injuries?: InjuryRecord[]; // 伤病记录列表
}

export interface GoalDetail {
  scorer: string;
  assist?: string;
  isPenalty?: boolean; // New: Is this goal a penalty?
}

// New Interface for detailed GK stats in a match
export interface GoalkeeperStat {
  player: string;
  conceded: number;
}

// New Interface for penalty saves
export interface PenaltySaveStat {
  player: string;
  count: number;
}

export interface MatchRecord extends DataItem {
  id?: string; // Unique ID for editing
  teamId?: string; // Data Isolation
  date: string;
  opponent: string; // Stored as name for now
  ourScore: number;
  opponentScore: number;
  location: string; // Home/Away/Neutral
  venue?: string;   // Specific field name (e.g. "Senayan Stadium")
  result?: string;
  
  // Basic Info
  season?: string;
  round?: number | string;
  coach?: string; // New: Head Coach for this match
  matchType?: '友谊赛' | '联赛' | '队内赛' | '杯赛' | string;
  format?: '五人制' | '八人制' | '十一人制' | string;
  
  // Squad Info
  squad?: string[];     // List of player names in the match squad
  starters?: string[];  // List of player names who started
  goalkeepers?: string[]; // Deprecated but kept for backward compatibility: List of player names
  
  // Detailed Stats
  goalsDetails?: GoalDetail[];
  goalkeeperStats?: GoalkeeperStat[]; // New: Detailed GK stats
  yellowCards?: string[]; // List of player names
  redCards?: string[];    // List of player names
  penaltiesWon?: string[]; // List of player names (who won the penalty)
  penaltiesMissed?: string[]; // New: List of player names (who missed the penalty)
  ownGoals?: string[];    // List of player names (who scored own goal)
  mvp?: string;           // New: 单场 MVP 球员姓名
  penaltySaves?: PenaltySaveStat[]; // New: 扑点球员及扑出点球数
  
  // 点球大战 (仅作为结果记录，不计入胜平负及球队进失球统计)
  hasPenaltyShootout?: boolean;
  penaltyShootoutOurScore?: number;
  penaltyShootoutOpponentScore?: number;
  
  notes?: string;
  
  // New Field: Explicitly control if this match counts towards team stats
  countForStats?: boolean; 
}

export interface AnalysisResponse {
  summary: string;
  keyTrends: string[];
  recommendations: string[];
}

export enum AppRoute {
  LOGIN = 'login',
  TEAM_SELECT = 'team-select', 
  DASHBOARD = 'dashboard',
  MATCH_LIST = 'match-list',
  MATCH_DETAIL = 'match-detail', // NEW
  DATA_ENTRY = 'data-entry',
  AI_INSIGHTS = 'ai-insights',
  OPPONENTS = 'opponents',
  SEASONS = 'seasons',
  VENUES = 'venues',
  PLAYERS = 'players',
  USERS_MANAGEMENT = 'users-management',
  TEAMS_MANAGEMENT = 'teams-management', 
  SETTINGS = 'settings'
}

export interface ChartDataPoint {
  name: string;
  value: number;
  [key: string]: string | number;
}

// --- Auth Types ---

export type UserRole = 'admin' | 'captain' | 'player';

export interface User {
  id: string;
  username: string;
  password?: string; // Stored as salted PBKDF2-SHA256 hash in user store; omitted from active session
  name: string;
  role: UserRole;
  teamIds: string[]; // List of Team IDs this user belongs to
  linkedPlayerNames?: Record<string, string>; // Map teamId -> playerName. Binds user to a specific player profile.
}

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
}

// --- Theme Types ---
export type ThemeColor = 
  'emerald' | 'blue' | 'rose' | 'violet' | 'orange' | 'slate' | 'cyan' | 'sky' | 'indigo' | 
  'red' | 'amber' | 'lime' | 'green' | 'teal' | 'purple' | 'fuchsia' | 'pink';

export interface ThemeConfig {
  primary: string;
  primaryHover: string;
  primaryLight: string;
  text: string;
}

// --- Storage Types ---

export const STORAGE_KEYS = {
  TEAMS: 'pitchstats_teams',
  DATA: 'pitchstats_data',
  OPPONENTS: 'pitchstats_opponents',
  SEASONS: 'pitchstats_seasons',
  VENUES: 'pitchstats_venues',
  PLAYERS: 'pitchstats_players',
  USERS: 'pitchstats_users',
  CURRENT_SESSION: 'pitchstats_session',
  THEME: 'pitchstats_theme'
};

export interface FullDatabase {
  teams: Team[];
  users: User[];
  matches: MatchRecord[];
  opponents: OpponentTeam[]; 
  seasons: TeamAsset[];   // Updated to TeamAsset
  venues: TeamAsset[];    // Updated to TeamAsset
  players: PlayerProfile[];
  theme?: ThemeColor; // Added theme persistence
}

// --- Component Props ---

export interface DashboardProps {
  data: DataItem[];
  seasons: TeamAsset[]; // Updated to full objects
}

export interface PlayerManagerProps {
  players: PlayerProfile[]; 
  matches: MatchRecord[];
  seasons: string[]; // Added sorted seasons
  onAddPlayer: (player: PlayerProfile) => void;
  onRemovePlayer: (name: string) => void;
  onEditPlayer: (oldName: string, newProfile: PlayerProfile) => void;
  onViewMatch?: (match: MatchRecord) => void; // New: View match detail from player stats
  currentUserRole?: UserRole; // Added to control view/edit permissions
}

export interface OpponentManagerProps {
  opponents: OpponentTeam[];
  matches: MatchRecord[];
  onAddOpponent: (team: OpponentTeam) => void;
  onRemoveOpponent: (id: string) => void;
  onEditOpponent: (id: string, name: string, logo?: string) => void;
  onViewMatch?: (match: MatchRecord) => void; // New: Support deep dive into matches
  currentTeamName?: string;
  currentTeamLogo?: string; // Added Logo
  currentUserRole?: UserRole; // Added for read-only check
}

export interface TeamManagerProps {
  teams: Team[];
  onAddTeam: (name: string, logo?: string) => void;
  onEditTeam: (id: string, name: string, logo?: string) => void;
}

// Updated Manager Props for Seasons/Venues
export interface SeasonManagerProps {
  seasons: TeamAsset[];
  onAddSeason: (name: string, sortOrder?: number, result?: string) => void;
  onRemoveSeason: (id: string) => void;
  onEditSeason: (id: string, newName: string, sortOrder?: number, result?: string) => void;
}

export interface VenueManagerProps {
  venues: TeamAsset[];
  onAddVenue: (name: string, sortOrder?: number) => void;
  onRemoveVenue: (id: string) => void;
  onEditVenue: (id: string, newName: string, sortOrder?: number) => void;
}

export interface SettingsPageProps {
  currentTheme: ThemeColor;
  onThemeChange: (theme: ThemeColor) => void;
}

export interface DataInputProps {
  onDataLoaded: (data: DataItem[], isAppend?: boolean) => void;
  opponentList: OpponentTeam[]; 
  seasonList: string[]; // Still passes string names for the dropdown
  venueList: string[];  // Still passes string names for the dropdown
  playerList: PlayerProfile[];
  onBack: () => void;
  initialData?: MatchRecord; 
  currentTeamName?: string;
}

export interface MatchListProps {
  matches: MatchRecord[];
  onNavigate: (route: AppRoute) => void;
  currentUserRole?: UserRole;
  seasons: string[];
  onEditMatch?: (match: MatchRecord) => void;
  onViewMatch?: (match: MatchRecord) => void; 
  currentTeamName?: string;
  currentTeamLogo?: string; // Added Logo
  opponentList?: OpponentTeam[];
}

export interface MatchDetailProps {
  match: MatchRecord;
  onBack: () => void;
  currentTeamName?: string;
  currentTeamLogo?: string; // Added Logo
  opponentList: OpponentTeam[];
  playerList: PlayerProfile[];
}

export const formatRoundLabel = (round?: string | number | null): string => {
  if (round === undefined || round === null) return '';
  const str = String(round).trim();
  if (!str) return '';
  if (/^\d+$/.test(str)) {
    return `第${str}轮`;
  }
  return str;
};