/*
  Warnings:

  - A unique constraint covering the columns `[registrationId]` on the table `Token` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Token" ADD COLUMN     "registrationId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Token_registrationId_key" ON "Token"("registrationId");

-- AddForeignKey
ALTER TABLE "Token" ADD CONSTRAINT "Token_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "WorkshopRegistration"("id") ON DELETE SET NULL ON UPDATE CASCADE;
