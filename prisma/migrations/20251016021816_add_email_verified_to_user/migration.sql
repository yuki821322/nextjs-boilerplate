/*
  Warnings:

  - Made the column `auth0Sub` on table `User` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "emailVerified" BOOLEAN,
ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "auth0Sub" SET NOT NULL;
