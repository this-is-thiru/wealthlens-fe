export interface PrivacyRight {
  right: string;
  section: string;
  means: string;
  endpoints: string[];
}

export interface PersonalDataItem {
  part: string;
  description: string;
}

export interface ConsentNotice {
  personalData: PersonalDataItem[];
  purpose: string;
  withdrawal: string;
  boardComplaint: string;
}

export interface PrivacyNotice {
  rights: PrivacyRight[];
  identifier: string;
  contact: string;
  grievanceResponseDays: number;
  purposeLapse: string;
  consent: ConsentNotice;
  version: string;
}
