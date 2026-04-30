-- CreateTable
CREATE TABLE "GroupBuySession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "productId" TEXT,
    "variantId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "requiredPeople" INTEGER NOT NULL DEFAULT 2,
    "discountRate" REAL NOT NULL DEFAULT 0.05,
    "discountCode" TEXT,
    "discountNodeId" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "GroupBuyParticipant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "customerId" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "identity" TEXT NOT NULL,
    "orderId" TEXT,
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GroupBuyParticipant_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "GroupBuySession" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "GroupBuySession_token_key" ON "GroupBuySession"("token");

-- CreateIndex
CREATE UNIQUE INDEX "GroupBuyParticipant_groupId_identity_key" ON "GroupBuyParticipant"("groupId", "identity");
