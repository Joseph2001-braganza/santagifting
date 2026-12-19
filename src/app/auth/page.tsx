import { AuthForm } from "@/components/auth-form";
import { safeReturnPath } from "@/lib/return-path";
import { isDev } from "@/lib/config";
export default async function Auth({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string }>;
}) {
  return (
    <AuthForm
      nextPath={safeReturnPath((await searchParams).next)}
      dev={isDev()}
      initialLogin={(await searchParams).mode === "login"}
    />
  );
}
