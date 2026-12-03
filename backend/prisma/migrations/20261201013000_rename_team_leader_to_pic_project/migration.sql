-- Drop old ForeignKey & index, rename column preserving all existing UUIDs, recreate index & ForeignKey
ALTER TABLE `projects`
  DROP FOREIGN KEY `projects_team_leader_id_fkey`,
  DROP INDEX `projects_team_leader_id_fkey`,
  CHANGE COLUMN `team_leader_id` `pic_project_id` VARCHAR(36) NULL,
  ADD INDEX `projects_pic_project_id_fkey` (`pic_project_id`),
  ADD CONSTRAINT `projects_pic_project_id_fkey` FOREIGN KEY (`pic_project_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Update default on applications.approval_tier_target
ALTER TABLE `applications` MODIFY COLUMN `approval_tier_target` VARCHAR(30) NOT NULL DEFAULT 'PIC_PROJECT';

-- Migrate existing rows in-place (zero data loss)
UPDATE `roles`
SET `role_code` = 'ROLE_PIC_PROJECT',
    `role_name` = 'PIC Project',
    `description` = 'Penanggung jawab proyek / koordinator tim (Tier 2 Approval)'
WHERE `role_code` = 'ROLE_TEAM_LEADER';

UPDATE `applications`
SET `approval_tier_target` = 'PIC_PROJECT'
WHERE `approval_tier_target` = 'TEAM_LEADER';

UPDATE `version_approval_logs`
SET `tier_level` = 'PIC_PROJECT'
WHERE `tier_level` = 'TEAM_LEADER';

UPDATE `notifications`
SET `title` = REPLACE(`title`, 'Team Leader', 'PIC Project'),
    `message` = REPLACE(`message`, 'Team Leader', 'PIC Project')
WHERE `title` LIKE '%Team Leader%' OR `message` LIKE '%Team Leader%';
