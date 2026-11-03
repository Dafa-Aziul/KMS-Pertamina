-- DropForeignKey
ALTER TABLE `notifications` DROP FOREIGN KEY `notifications_user_id_fkey`;

-- AlterTable
ALTER TABLE `notifications` ADD COLUMN `deleted_at` DATETIME(3) NULL;

-- DropIndex
DROP INDEX `idx_notifications_user_unread` ON `notifications`;

-- CreateIndex
CREATE INDEX `idx_notifications_user_unread` ON `notifications`(`user_id`, `deleted_at`, `is_read`, `created_at`);

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
