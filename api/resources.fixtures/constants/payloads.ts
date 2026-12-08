export const PAYLOADS = {
  PRIVACY_POLICY: 'privacy_policy',
  TERM_OF_USE: 'term_of_use',
  WHO_IS_EDEN: 'who_is_eden',
  EXPERIENCE: 'experience',
  DEGREE: 'degree',
  SKILLS: 'skills',
  CONTACT_SIMPLE: 'contact_simple',
  REWARDS: 'rewards',
  SUMMARY: 'summary',
  HOBBIES: 'hobbies',
  QUALITIES_DEFECT: 'qualities_defect',
  JOKE: 'joke',
  PDF_CV: 'pdf_cv',
  PRICING: 'pricing',
  WORKING_CONDITIONS: 'working_conditions',
  ALL_POSSIBILITIES: 'all_possibilities',
  CHANGE_LANGUAGE: 'change_language',
  SOCIAL_LINKS: 'social_links',
  COMPANY_EXPERIENCE: 'company_experience-',
} as const;
export const makePayloadCompanyExperience = (company: string): string => PAYLOADS.COMPANY_EXPERIENCE + company;
export const getCompanyPayloadCompanyExperience = (payload: string): string =>
  payload.slice(PAYLOADS.COMPANY_EXPERIENCE.length);
export default PAYLOADS;
