import type { WearerGender } from "../content/types";

export const genderLabel = { male: "男用", female: "女用" };

export function GearGender({ gender }: { gender?: WearerGender }) {
  if (!gender) return null;
  return <span className="gearGender">{genderLabel[gender]}</span>;
}
