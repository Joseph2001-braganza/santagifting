export const brand = {
  name: "SleighMail",
  tagline: "A little wish. A little magic.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  relayDomain: process.env.RELAY_DOMAIN || "gifts.sleighmail.in",
};
export const isDev = () =>
  process.env.NEXT_PUBLIC_DEV_MODE === "true" &&
  process.env.NODE_ENV !== "production";
export const money = (value: number) =>
  `₹${new Intl.NumberFormat("en-IN").format(value)}`;
