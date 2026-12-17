export type Gift = {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  targetInr: number;
  fundedInr: number;
  note: string;
  amazonUrl: string;
  state: string;
  manualLocked: boolean;
  updatedAt: string;
  contributions: GiftNote[];
};
export type GiftNote = {
  id: string;
  amountInr: number;
  senderAlias: string;
  message: string;
  receivedAt: string;
  verifiedByDkim: boolean;
  overfunded: boolean;
};
export type PublicWishlist = {
  id: string;
  username: string;
  name: string;
  avatar: string;
  bio: string;
  updatedAt: string;
  items: Gift[];
};
