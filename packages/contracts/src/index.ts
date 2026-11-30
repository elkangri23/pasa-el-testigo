export interface HealthResponse {
  service: string;
  status: "ready";
}

export interface LivenessResponse {
  service: string;
  status: "ok";
}

export interface ReadinessResponse {
  service: string;
  status: "ready" | "not_ready";
  database: "up" | "down";
}

export { personScaleDescriptors, personScaleMeaning } from "./person-scales";
export type { PersonScaleDimension, PersonScaleLevel } from "./person-scales";
