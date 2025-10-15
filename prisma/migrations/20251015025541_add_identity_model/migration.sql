-- CreateTable
CREATE TABLE "public"."identities" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerSub" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "identities_userId_idx" ON "public"."identities"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "identities_provider_providerSub_key" ON "public"."identities"("provider", "providerSub");

-- AddForeignKey
ALTER TABLE "public"."identities" ADD CONSTRAINT "identities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
