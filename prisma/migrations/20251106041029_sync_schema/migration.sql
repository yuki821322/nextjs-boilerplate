-- AlterTable
ALTER TABLE "public"."rooms" ADD COLUMN     "resetAt" TIMESTAMP(3),
ADD COLUMN     "resetVersion" INTEGER NOT NULL DEFAULT 0;
