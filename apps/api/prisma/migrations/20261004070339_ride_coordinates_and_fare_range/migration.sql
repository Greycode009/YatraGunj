/*
  Warnings:

  - Added the required column `dropLat` to the `rides` table without a default value. This is not possible if the table is not empty.
  - Added the required column `dropLng` to the `rides` table without a default value. This is not possible if the table is not empty.
  - Added the required column `maxFare` to the `rides` table without a default value. This is not possible if the table is not empty.
  - Added the required column `minFare` to the `rides` table without a default value. This is not possible if the table is not empty.
  - Added the required column `pickupLat` to the `rides` table without a default value. This is not possible if the table is not empty.
  - Added the required column `pickupLng` to the `rides` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "rides" ADD COLUMN     "dropLat" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "dropLng" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "maxFare" INTEGER NOT NULL,
ADD COLUMN     "minFare" INTEGER NOT NULL,
ADD COLUMN     "pickupLat" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "pickupLng" DOUBLE PRECISION NOT NULL,
ALTER COLUMN "pickupPoint" DROP NOT NULL,
ALTER COLUMN "dropPoint" DROP NOT NULL;
