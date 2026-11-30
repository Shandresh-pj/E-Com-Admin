export type FestivalCategory =
  | 'NATIONAL'
  | 'HINDU'
  | 'MUSLIM'
  | 'CHRISTIAN'
  | 'SIKH'
  | 'BUDDHIST'
  | 'JAIN'
  | 'REGIONAL'
  | 'SECULAR';

export interface FestivalThemeConfig {
  theme_name: string;
  animation_type: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  background_gradient?: string;
  badge_text: string;
  badge_icon: string;
  illustration_preset: string;
  particle_config?: any;
}

export interface FestivalItem {
  id: number;
  slug: string;
  name: string;
  native_name?: string;
  category: FestivalCategory | string;
  description?: string;
  significance?: string;
  greeting_title: string;
  greeting_message?: string;
  default_priority: number;
  tithi_name?: string;
  panchang_details?: string;
  is_gazetted_holiday: boolean;
  is_restricted_holiday: boolean;
  is_holiday_for_state?: boolean;
  source_reference?: string;
  theme: FestivalThemeConfig;
}

export interface UpcomingFestivalItem {
  id: number;
  slug: string;
  name: string;
  native_name?: string;
  category: string;
  description?: string;
  significance?: string;
  greeting_title?: string;
  greeting_message?: string;
  default_priority?: number;
  gregorian_date: string;
  tithi_name?: string;
  days_away: number;
  relative_text: string;
  is_gazetted_holiday: boolean;
  is_restricted_holiday: boolean;
  theme?: FestivalThemeConfig;
}

export interface TodayFestivalResponse {
  has_festival: boolean;
  ist_date: string;
  server_time: string;
  state_filter: string;
  festival: FestivalItem | null;
  all_festivals_today: FestivalItem[];
  next_festival: UpcomingFestivalItem | null;
  upcoming_festivals: UpcomingFestivalItem[];
}

export interface CalendarFestivalItem {
  occurrence_id: number;
  festival_id: number;
  slug: string;
  name: string;
  native_name?: string;
  category: string;
  description?: string;
  significance?: string;
  greeting_title?: string;
  greeting_message?: string;
  default_priority?: number;
  calendar_year: number;
  gregorian_date: string;
  tithi_name?: string;
  panchang_details?: string;
  is_gazetted_holiday: boolean;
  is_restricted_holiday: boolean;
  regional_holiday_states: string[];
  applicable_states: string[];
  source_reference: string;
  is_verified: boolean;
  theme?: FestivalThemeConfig;
}

export interface IndianState {
  code: string;
  name: string;
  region: string;
}
