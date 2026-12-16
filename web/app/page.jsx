import { cookies } from "next/headers";
import Home from "./Home";
export default async function Page() {
  return (
    <Home
      signedIn={(await cookies()).has("party")}
      googleReady={Boolean(
        process.env.GOOGLE_APPLICATION_CREDENTIALS &&
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
        process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      )}
      demo={process.env.DISABLE_DEMO !== "true"}
    />
  );
}
