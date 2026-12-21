export interface Organization {
  id: number;
  name: string;
  plan: "Default" | "Plus" | "Pro";
  features: { lecture_summaries: boolean; theme_versions: boolean };
}
