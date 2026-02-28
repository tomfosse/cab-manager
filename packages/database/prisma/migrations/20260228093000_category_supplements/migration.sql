-- AlterTable
ALTER TABLE "TariffRule" ADD COLUMN     "extraPassengerCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "extraPassengerFrom" INTEGER NOT NULL DEFAULT 5;

-- AlterTable
ALTER TABLE "VehicleCategory" ADD COLUMN     "supplementCents" INTEGER NOT NULL DEFAULT 0;
