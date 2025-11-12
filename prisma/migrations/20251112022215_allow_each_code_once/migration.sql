-- CreateTable
CREATE TABLE "public"."CodeRedemption" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "codeType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodeRedemption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CodeRedemption_userId_codeType_key" ON "public"."CodeRedemption"("userId", "codeType");

-- AddForeignKey
ALTER TABLE "public"."CodeRedemption" ADD CONSTRAINT "CodeRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
