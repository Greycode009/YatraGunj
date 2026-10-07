-- Phase 13 features: saved places (Home / Work) and support tickets ("Report a problem").
-- CreateEnum
CREATE TYPE "SavedPlaceKind" AS ENUM ('HOME', 'WORK');

-- AlterTable
ALTER TABLE "complaints" ADD COLUMN     "repliedAt" TIMESTAMP(3),
ADD COLUMN     "reporterRole" "Role" NOT NULL DEFAULT 'RIDER';

-- CreateTable
CREATE TABLE "saved_places" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "SavedPlaceKind" NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "landmark" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "saved_places_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "saved_places_userId_kind_key" ON "saved_places"("userId", "kind");

-- CreateIndex
CREATE INDEX "complaints_reporterId_createdAt_idx" ON "complaints"("reporterId", "createdAt");

-- AddForeignKey
ALTER TABLE "saved_places" ADD CONSTRAINT "saved_places_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
