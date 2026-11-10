-- DropForeignKey
ALTER TABLE `user_projects` DROP FOREIGN KEY `user_projects_project_id_fkey`;

-- DropForeignKey
ALTER TABLE `user_projects` DROP FOREIGN KEY `user_projects_user_id_fkey`;

-- DropTable
DROP TABLE `user_projects`;

-- AlterTable
ALTER TABLE `notifications`
    ADD COLUMN `project_id` VARCHAR(36) NULL,
    ADD COLUMN `application_id` VARCHAR(36) NULL,
    ADD COLUMN `version_id` VARCHAR(36) NULL;

-- Backfill data from reference_url
UPDATE `notifications`
SET 
    `application_id` = CASE 
        WHEN `reference_url` LIKE '/applications/%/versions/%' THEN 
            SUBSTRING_INDEX(SUBSTRING_INDEX(`reference_url`, '/versions/', 1), '/applications/', -1)
        ELSE NULL 
    END,
    `version_id` = CASE 
        WHEN `reference_url` LIKE '/applications/%/versions/%' THEN 
            SUBSTRING_INDEX(`reference_url`, '/', -1)
        ELSE NULL 
    END,
    `project_id` = CASE 
        WHEN `reference_type` = 'PROJECT' THEN `reference_id`
        WHEN `reference_url` LIKE '/applications/%/versions/%' THEN (
            SELECT `applications`.`project_id` 
            FROM `applications` 
            WHERE `applications`.`id` = SUBSTRING_INDEX(SUBSTRING_INDEX(`notifications`.`reference_url`, '/versions/', 1), '/applications/', -1) 
            LIMIT 1
        )
        ELSE NULL
    END;

-- DropColumn
ALTER TABLE `notifications` DROP COLUMN `reference_url`;
