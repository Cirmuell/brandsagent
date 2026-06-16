export type NavTab = "dashboard" | "strategy" | "studio" | "uiux" | "guide" | "content" | "settings";

export interface BrandProfile {
  id: string;
  name: string;
  industry: string;
  description: string;
  createdAt: Date;
}

export interface StrategyDocument {
  id: string;
  title: string;
  type: "positioning" | "messaging" | "audience" | "competitive";
  content: string;
  createdAt: Date;
}

export interface TrainingFile {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: Date;
}
