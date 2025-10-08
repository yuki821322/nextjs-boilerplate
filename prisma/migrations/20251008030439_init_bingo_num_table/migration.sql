-- CreateTable
CREATE TABLE "public"."bingo_num" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bingo_num_pkey" PRIMARY KEY ("id")
);
