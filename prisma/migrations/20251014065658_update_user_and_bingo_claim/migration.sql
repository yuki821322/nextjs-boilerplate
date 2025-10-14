-- DropForeignKey
ALTER TABLE "public"."Todo" DROP CONSTRAINT "Todo_userId_fkey";

-- CreateIndex
CREATE INDEX "bingo_claims_userId_idx" ON "public"."bingo_claims"("userId");

-- AddForeignKey
ALTER TABLE "public"."bingo_claims" ADD CONSTRAINT "bingo_claims_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
