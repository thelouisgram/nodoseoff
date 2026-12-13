import { DrugProps, ScheduleItem } from "../types/dashboard";
import type { Info } from "../types/user";

export type { Info };

export interface AppType {
  info: Info[];
  drugs: DrugProps[];
  completedDrugs: DrugProps[];
  schedule: ScheduleItem[];
  allergies: DrugProps[];
  drugDetails: DrugProps[];
  activeAllergy: string;
  profilePicture: string;
  otcDrugs: string;
  herbs: string
}