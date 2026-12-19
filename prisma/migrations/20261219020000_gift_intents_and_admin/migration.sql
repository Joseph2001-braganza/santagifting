-- AlterTable
ALTER TABLE "Contribution" ADD COLUMN     "giftIntentId" TEXT;

-- CreateTable
CREATE TABLE "GiftIntent" (
    "id" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "relayCode" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "amountInr" INTEGER NOT NULL,
    "publicNote" TEXT NOT NULL DEFAULT '',
    "anonymous" BOOLEAN NOT NULL DEFAULT true,
    "status" TEXT NOT NULL DEFAULT 'AWAITING_EMAIL',
    "inboundMessageHash" TEXT,
    "giftFingerprint" TEXT,
    "providerMessageId" TEXT,
    "failureCode" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "forwardedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GiftIntent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "AdminAudit" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GiftIntent_relayCode_key" ON "GiftIntent"("relayCode");

-- CreateIndex
CREATE UNIQUE INDEX "GiftIntent_inboundMessageHash_key" ON "GiftIntent"("inboundMessageHash");

-- CreateIndex
CREATE UNIQUE INDEX "GiftIntent_giftFingerprint_key" ON "GiftIntent"("giftFingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "GiftIntent_providerMessageId_key" ON "GiftIntent"("providerMessageId");

-- CreateIndex
CREATE INDEX "GiftIntent_createdAt_idx" ON "GiftIntent"("createdAt");

-- CreateIndex
CREATE INDEX "GiftIntent_status_createdAt_idx" ON "GiftIntent"("status", "createdAt");

-- CreateIndex
CREATE INDEX "GiftIntent_itemId_createdAt_idx" ON "GiftIntent"("itemId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GiftIntent_senderId_requestKey_key" ON "GiftIntent"("senderId", "requestKey");

-- CreateIndex
CREATE INDEX "RateLimitBucket_expiresAt_idx" ON "RateLimitBucket"("expiresAt");

-- CreateIndex
CREATE INDEX "AdminAudit_createdAt_idx" ON "AdminAudit"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_giftIntentId_key" ON "Contribution"("giftIntentId");

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_giftIntentId_fkey" FOREIGN KEY ("giftIntentId") REFERENCES "GiftIntent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftIntent" ADD CONSTRAINT "GiftIntent_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftIntent" ADD CONSTRAINT "GiftIntent_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "WishlistItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

