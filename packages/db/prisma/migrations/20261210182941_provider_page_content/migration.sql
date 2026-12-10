-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "announcement" TEXT,
ADD COLUMN     "contactPhone" TEXT,
ADD COLUMN     "pageTheme" TEXT NOT NULL DEFAULT 'classic',
ADD COLUMN     "policies" JSONB,
ADD COLUMN     "prepNotes" JSONB,
ADD COLUMN     "terms" TEXT;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "category" TEXT;
