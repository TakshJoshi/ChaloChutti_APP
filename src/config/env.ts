import * as Application from "expo-application";

type AppEnv = "uat" | "prod";

// The installed app's ID decides the environment, so a UAT build can never
// call the production API by mistake. Flavors: android/app/build.gradle.
const appEnv: AppEnv = Application.applicationId?.endsWith(".uat")
  ? "uat"
  : "prod";

const apiBaseUrls: Record<AppEnv, string> = {
  // TODO: replace with the real UAT URL. ".invalid" never resolves, by design.
  uat: "https://uat-api.invalid/staycore/api/v1",
  prod: "https://api.chalochutti.com/staycore/api/v1",
};

export const env = {
  appEnv,
  apiBaseUrl: apiBaseUrls[appEnv],
} as const;
