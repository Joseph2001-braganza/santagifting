import { AuthForm } from "@/components/auth-form";
import { isDev } from "@/lib/config";
export default async function Auth({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <AuthForm
      dev={isDev()}
      initialLogin={(await searchParams).mode === "login"}
    />
  );
}
