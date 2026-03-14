export interface DesignConcept {
  id: string;
  title: string;
  description: string;
  rationale: string;
  image_url?: string;
  vector_data?: Record<string, unknown>;
  status: 'draft' | 'selected';
}

export interface GeneratedVisuals {
  concepts: {
    title: string;
    description: string;
    rationale: string;
    logo_type: string;
    visual_elements?: string;
    psychological_impact?: string;
    use_cases?: string;
  }[];
  palette: {
    hex: string;
    name: string;
    role: string;
    psychology?: string;
  }[];
  typography: {
    display: string;
    body: string;
    rationale: string;
  };
}

export type LoadingPhase =
  | 'idle'
  | 'fetching-strategy'
  | 'consulting-knowledge'
  | 'sketching-concepts'
  | 'refining-palette'
  | 'complete'
  | 'error';
