export interface UserCoords {
  lat: number;
  lon: number;
}

export interface UserProfile {
  uid: string;
  nombre: string;
  municipio: string;
  isPremium: boolean;
  coords: UserCoords;
  avatarUrl?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  timestamp: number;
  encrypted?: boolean;
}

export interface QuakeAlert {
  mag: number;
  place: string;
  time: number;
  distance: number;
}

export interface WeatherData {
  temperature: number;
  humidity: number;
  pressure: number;
  conditionCode: string; // 'rain' | 'fog' | 'clear' | 'cloudy'
  rawCode: number;
}
