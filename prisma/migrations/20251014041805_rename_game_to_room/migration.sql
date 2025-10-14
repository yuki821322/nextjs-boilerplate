/*
  Warnings:

  - You are about to drop the `bingo_num` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "public"."bingo_num";

-- CreateTable
CREATE TABLE "public"."rooms" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."drawn_numbers" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "number" SMALLINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "drawn_numbers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."bingo_claims" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "userId" TEXT,
    "displayName" TEXT,
    "cardId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bingo_claims_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rooms_slug_key" ON "public"."rooms"("slug");

-- CreateIndex
CREATE INDEX "drawn_numbers_roomId_createdAt_idx" ON "public"."drawn_numbers"("roomId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "drawn_numbers_roomId_number_key" ON "public"."drawn_numbers"("roomId", "number");

-- CreateIndex
CREATE INDEX "bingo_claims_roomId_createdAt_idx" ON "public"."bingo_claims"("roomId", "createdAt");

-- AddForeignKey
ALTER TABLE "public"."drawn_numbers" ADD CONSTRAINT "drawn_numbers_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "public"."rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."bingo_claims" ADD CONSTRAINT "bingo_claims_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "public"."rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
