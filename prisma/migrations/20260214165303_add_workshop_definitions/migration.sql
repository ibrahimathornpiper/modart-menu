-- AlterTable
ALTER TABLE "Workshop" ADD COLUMN     "definitionId" TEXT;

-- CreateTable
CREATE TABLE "WorkshopDefinition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "image" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkshopDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkshopSchedule" (
    "id" TEXT NOT NULL,
    "definitionId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "time" TEXT NOT NULL,
    "endTime" TEXT,

    CONSTRAINT "WorkshopSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkshopDefinition_slug_key" ON "WorkshopDefinition"("slug");

-- AddForeignKey
ALTER TABLE "Workshop" ADD CONSTRAINT "Workshop_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "WorkshopDefinition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkshopSchedule" ADD CONSTRAINT "WorkshopSchedule_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "WorkshopDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
