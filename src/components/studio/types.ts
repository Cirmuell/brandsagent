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
    color_application?: string;
    typography_treatment?: string;
  }[];
  palette: {
    hex: string;
    rgb?: string;
    cmyk?: string;
    name: string;
    role: string;
    psychology?: string;
  }[];
  typography: {
    display: string;
    display_weight?: string;
    body: string;
    body_weight?: string;
    tracking?: string;
    hierarchy_example?: string;
    rationale: string;
    display_url?: string;
    body_url?: string;
    custom_fonts?: Record<string, string>;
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
