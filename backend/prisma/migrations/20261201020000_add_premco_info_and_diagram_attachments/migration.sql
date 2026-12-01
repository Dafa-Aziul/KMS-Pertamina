-- AlterTable
ALTER TABLE `application_information` ADD COLUMN `access_internal` VARCHAR(20) NULL,
    ADD COLUMN `access_internal_remark` TEXT NULL,
    ADD COLUMN `access_published_internet` VARCHAR(20) NULL,
    ADD COLUMN `access_published_internet_remark` TEXT NULL,
    ADD COLUMN `application_landscape` VARCHAR(150) NULL,
    ADD COLUMN `business_it_solution_no` VARCHAR(100) NULL,
    ADD COLUMN `business_relationship_no` VARCHAR(100) NULL,
    ADD COLUMN `business_requestor` VARCHAR(150) NULL,
    ADD COLUMN `business_user` VARCHAR(255) NULL,
    ADD COLUMN `coverage_area` VARCHAR(150) NULL,
    ADD COLUMN `dev_system_type` VARCHAR(50) NULL,
    ADD COLUMN `document_classification` VARCHAR(100) NULL,
    ADD COLUMN `rfc_number` VARCHAR(100) NULL,
    ADD COLUMN `security_penetration_test` TEXT NULL,
    ADD COLUMN `security_reverse_proxy` TEXT NULL,
    ADD COLUMN `security_secure_coding` TEXT NULL,
    ADD COLUMN `solution_design_no` VARCHAR(100) NULL,
    ADD COLUMN `value_chain` VARCHAR(150) NULL,
    ADD COLUMN `value_rp` VARCHAR(100) NULL,
    ADD COLUMN `work_order_number` VARCHAR(100) NULL;

-- CreateTable
CREATE TABLE `application_role_attachments` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `file_url` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL,
    `file_size` BIGINT NOT NULL,
    `file_hash` VARCHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_role_attachments_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_architecture_diagrams` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `diagram_type` VARCHAR(50) NOT NULL DEFAULT 'SYSTEM_ARCHITECTURE',
    `title` VARCHAR(150) NOT NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `file_url` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL,
    `file_size` BIGINT NOT NULL,
    `file_hash` VARCHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_arch_diagrams_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `application_role_attachments` ADD CONSTRAINT `application_role_attachments_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_architecture_diagrams` ADD CONSTRAINT `application_architecture_diagrams_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
