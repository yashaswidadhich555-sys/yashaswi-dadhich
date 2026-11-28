export interface BrandConfig {
  brandName: string;
  brandTagline: string;
  developerAttribution: string;
  allowNewRegistrations: boolean;
  maintenanceMode: boolean;
  maxInputChars: number;
  aiProvider: string;
  aiModel: string;
  providerConfigured: boolean;
}

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  brandName: 'Vespera',
  brandTagline:
    'Thoughtful text intelligence for study, engineering, writing, and structured reasoning.',
  developerAttribution: 'DEVELOPED BY : YASHASWI DADHICH',
  allowNewRegistrations: true,
  maintenanceMode: false,
  maxInputChars: 8000,
  aiProvider: 'gemini',
  aiModel: 'gemini-4-hydrogen',
  providerConfigured: true,
};
