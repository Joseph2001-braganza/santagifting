export function safeReturnPath(value?: string) {
  if (!value) return "/dashboard";
  if (["/dashboard", "/admin", "/gifts"].includes(value)) return value;
  try {
    const url = new URL(value, "https://local.invalid");
    if (
      url.origin === "https://local.invalid" &&
      (url.pathname === "/" ||
        /^\/wish\/[a-zA-Z0-9_-]{1,100}$/.test(url.pathname)) &&
      /^[a-zA-Z0-9_-]{1,100}$/.test(url.searchParams.get("gift") || "")
    )
      return `${url.pathname}?gift=${encodeURIComponent(url.searchParams.get("gift")!)}`;
  } catch {}
  return "/dashboard";
}
