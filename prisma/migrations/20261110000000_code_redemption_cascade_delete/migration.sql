-- User を削除した時に CodeRedemption も一緒に削除されるようにする
ALTER TABLE "public"."CodeRedemption" DROP CONSTRAINT "CodeRedemption_userId_fkey";

ALTER TABLE "public"."CodeRedemption" ADD CONSTRAINT "CodeRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
