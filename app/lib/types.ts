export interface Contact {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
}
export interface Experience {
  id: string;
  title: string;
  company: string;
  location: string;
  start: string;
  end: string;
  bullets: string[];
}
export interface Education {
  id: string;
  degree: string;
  school: string;
  location: string;
  start: string;
  end: string;
  details: string;
}
export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
}
export interface Project {
  id: string;
  name: string;
  link: string;
  bullets: string[];
}
export interface Certification {
  id: string;
  name: string;
  issuer: string;
  date: string;
}
export interface Language {
  id: string;
  name: string;
  level: string;
}
export interface CvData {
  contact: Contact;
  summary: string;
  experience: Experience[];
  education: Education[];
  skills: SkillGroup[];
  projects: Project[];
  certifications: Certification[];
  languages: Language[];
}

export interface Job {
  title: string;
  company: string;
  location: string;
  description: string;
  url: string;
}

export interface CvDoc {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  data: CvData;
  job: Job | null;
}

export type CheckStatus = "pass" | "warn" | "fail";
export interface AtsCheck {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  weight: number;
}

export type Importance = "must" | "nice";
export type MatchStatus = "met" | "partial" | "missing";
export interface Requirement {
  text: string;
  importance: Importance;
  status: MatchStatus;
  evidence: string;
  advice: string;
}
export interface Keyword {
  term: string;
  importance: Importance;
  found: boolean;
}
export interface Finding {
  severity: "high" | "medium" | "low";
  section: string;
  title: string;
  detail: string;
}
export interface Rewrite {
  before: string;
  after: string;
  why: string;
}
export interface Scores {
  overall: number;
  ats: number;
  content: number;
  /** null when no job was given */
  match: number | null;
}
export interface Report {
  verdict: string;
  scores: Scores;
  checks: AtsCheck[];
  requirements: Requirement[];
  keywords: Keyword[];
  strengths: string[];
  findings: Finding[];
  rewrites: Rewrite[];
}
export interface Analysis {
  id: string;
  createdAt: number;
  fileName: string;
  resumePath: string;
  imagePath: string;
  text: string;
  job: Job | null;
  report: Report | null;
}

/** What we could learn from the uploaded file itself. */
export interface DocumentInfo {
  kind: "pdf" | "docx";
  text: string;
  pages: number;
  multiColumn: boolean;
  images: number;
  tables: number;
  /** true when text had to be recovered with OCR */
  scanned: boolean;
}
