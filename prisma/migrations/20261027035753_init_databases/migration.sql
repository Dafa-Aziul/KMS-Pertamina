-- CreateTable
CREATE TABLE `functions` (
    `id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `functions_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `projects` (
    `id` VARCHAR(36) NOT NULL,
    `project_name` VARCHAR(150) NOT NULL,
    `function_id` VARCHAR(36) NOT NULL,
    `team_leader_id` VARCHAR(36) NULL,
    `manager_id` VARCHAR(36) NULL,
    `vp_id` VARCHAR(36) NULL,
    `description` TEXT NULL,
    `image_url` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_projects_function`(`function_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` VARCHAR(36) NOT NULL,
    `role_name` VARCHAR(100) NOT NULL,
    `role_code` VARCHAR(50) NOT NULL,
    `description` TEXT NULL,
    `is_system` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `roles_role_code_key`(`role_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `permissions` (
    `id` VARCHAR(36) NOT NULL,
    `permission_code` VARCHAR(100) NOT NULL,
    `permission_name` VARCHAR(150) NOT NULL,
    `module` VARCHAR(50) NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `description` TEXT NULL,

    UNIQUE INDEX `permissions_permission_code_key`(`permission_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_permissions` (
    `id` VARCHAR(36) NOT NULL,
    `role_id` VARCHAR(36) NOT NULL,
    `permission_id` VARCHAR(36) NOT NULL,

    UNIQUE INDEX `uq_role_permission`(`role_id`, `permission_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(36) NOT NULL,
    `function_id` VARCHAR(36) NOT NULL,
    `role_id` VARCHAR(36) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `email` VARCHAR(150) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `job_title` VARCHAR(100) NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_projects` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `project_id` VARCHAR(36) NOT NULL,
    `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_user_projects_user`(`user_id`),
    UNIQUE INDEX `uq_user_project`(`user_id`, `project_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_applications` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` VARCHAR(36) NOT NULL,
    `application_id` VARCHAR(36) NOT NULL,
    `assigned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_user_apps_user`(`user_id`),
    UNIQUE INDEX `uq_user_application`(`user_id`, `application_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `applications` (
    `id` VARCHAR(36) NOT NULL,
    `project_id` VARCHAR(36) NOT NULL,
    `application_name` VARCHAR(150) NOT NULL,
    `application_type` VARCHAR(50) NOT NULL,
    `pic_id` VARCHAR(36) NULL,
    `approval_tier_target` VARCHAR(30) NOT NULL DEFAULT 'TEAM_LEADER',
    `description` TEXT NULL,
    `development_status` VARCHAR(30) NOT NULL DEFAULT 'DEVELOPMENT',
    `image_url` VARCHAR(255) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_applications_project`(`project_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_versions` (
    `id` VARCHAR(36) NOT NULL,
    `application_id` VARCHAR(36) NOT NULL,
    `version_number` VARCHAR(30) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `change_note` TEXT NULL,
    `created_by` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_app_versions_app`(`application_id`),
    UNIQUE INDEX `uq_app_version`(`application_id`, `version_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `version_approval_logs` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `tier_level` VARCHAR(30) NOT NULL,
    `approver_id` VARCHAR(36) NOT NULL,
    `action` VARCHAR(30) NOT NULL,
    `approval_code` VARCHAR(50) NOT NULL,
    `content_hash` VARCHAR(64) NOT NULL,
    `signature_hash` VARCHAR(128) NOT NULL,
    `ip_address` VARCHAR(45) NOT NULL,
    `user_agent` TEXT NOT NULL,
    `comments` TEXT NULL,
    `action_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `version_approval_logs_approval_code_key`(`approval_code`),
    INDEX `idx_approval_code`(`approval_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_about` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `overview` TEXT NOT NULL,
    `objective` TEXT NOT NULL,
    `target_user` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `application_about_application_version_id_key`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_information` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `status` VARCHAR(50) NULL,
    `first_developed` DATE NULL,
    `last_updated` DATE NULL,
    `total_users` VARCHAR(50) NULL,
    `developer` VARCHAR(150) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `application_information_application_version_id_key`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_links` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `link_type` VARCHAR(50) NOT NULL,
    `label` VARCHAR(100) NOT NULL,
    `url` VARCHAR(255) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_links_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_roles` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `role_name` VARCHAR(100) NOT NULL,
    `access_level` VARCHAR(100) NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_roles_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_features` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `feature_name` VARCHAR(150) NOT NULL,
    `description` TEXT NOT NULL,
    `build_date` DATE NULL,
    `last_updated` DATE NULL,

    INDEX `idx_features_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `role_feature_access` (
    `id` VARCHAR(36) NOT NULL,
    `role_id` VARCHAR(36) NOT NULL,
    `feature_id` VARCHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uq_role_feature`(`role_id`, `feature_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `feature_flows` (
    `id` VARCHAR(36) NOT NULL,
    `feature_id` VARCHAR(36) NOT NULL,
    `flow_name` VARCHAR(150) NOT NULL,
    `flow_type` VARCHAR(50) NOT NULL,
    `source_url` VARCHAR(255) NULL,
    `preview_url` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_flows_feature`(`feature_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `feature_screens` (
    `id` VARCHAR(36) NOT NULL,
    `feature_id` VARCHAR(36) NOT NULL,
    `screen_name` VARCHAR(150) NOT NULL,
    `description` TEXT NULL,
    `image_url` VARCHAR(255) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `idx_screens_feature`(`feature_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_architecture_layers` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `layer_order` INTEGER NOT NULL,
    `layer_name` VARCHAR(100) NOT NULL,
    `layer_type` VARCHAR(50) NOT NULL,
    `description` TEXT NULL,

    INDEX `idx_arch_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_technology_stack` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `technology_name` VARCHAR(100) NOT NULL,
    `value` TEXT NULL,

    INDEX `idx_tech_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_development_history` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `history_date` DATE NOT NULL,
    `title` VARCHAR(150) NOT NULL,
    `description` TEXT NOT NULL,

    INDEX `idx_history_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_team_developers` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `role` VARCHAR(100) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `contact` VARCHAR(150) NULL,

    INDEX `idx_team_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `application_documents` (
    `id` VARCHAR(36) NOT NULL,
    `application_version_id` VARCHAR(36) NOT NULL,
    `document_name` VARCHAR(150) NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `version_number` VARCHAR(30) NOT NULL,
    `summary` TEXT NULL,
    `total_pages` INTEGER NULL,
    `file_name` VARCHAR(255) NOT NULL,
    `file_path` VARCHAR(255) NOT NULL,
    `file_hash` VARCHAR(64) NOT NULL,
    `file_extension` VARCHAR(20) NOT NULL,
    `file_size` BIGINT NOT NULL,
    `last_updated` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_docs_version`(`application_version_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_function_id_fkey` FOREIGN KEY (`function_id`) REFERENCES `functions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_team_leader_id_fkey` FOREIGN KEY (`team_leader_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_manager_id_fkey` FOREIGN KEY (`manager_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_vp_id_fkey` FOREIGN KEY (`vp_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_permissions` ADD CONSTRAINT `role_permissions_permission_id_fkey` FOREIGN KEY (`permission_id`) REFERENCES `permissions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_function_id_fkey` FOREIGN KEY (`function_id`) REFERENCES `functions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_projects` ADD CONSTRAINT `user_projects_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_projects` ADD CONSTRAINT `user_projects_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_applications` ADD CONSTRAINT `user_applications_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_applications` ADD CONSTRAINT `user_applications_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `applications` ADD CONSTRAINT `applications_project_id_fkey` FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `applications` ADD CONSTRAINT `applications_pic_id_fkey` FOREIGN KEY (`pic_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_versions` ADD CONSTRAINT `application_versions_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `applications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_versions` ADD CONSTRAINT `application_versions_created_by_fkey` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `version_approval_logs` ADD CONSTRAINT `version_approval_logs_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `version_approval_logs` ADD CONSTRAINT `version_approval_logs_approver_id_fkey` FOREIGN KEY (`approver_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_about` ADD CONSTRAINT `application_about_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_information` ADD CONSTRAINT `application_information_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_links` ADD CONSTRAINT `application_links_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_roles` ADD CONSTRAINT `application_roles_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_features` ADD CONSTRAINT `application_features_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_feature_access` ADD CONSTRAINT `role_feature_access_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `application_roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `role_feature_access` ADD CONSTRAINT `role_feature_access_feature_id_fkey` FOREIGN KEY (`feature_id`) REFERENCES `application_features`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `feature_flows` ADD CONSTRAINT `feature_flows_feature_id_fkey` FOREIGN KEY (`feature_id`) REFERENCES `application_features`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `feature_screens` ADD CONSTRAINT `feature_screens_feature_id_fkey` FOREIGN KEY (`feature_id`) REFERENCES `application_features`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_architecture_layers` ADD CONSTRAINT `application_architecture_layers_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_technology_stack` ADD CONSTRAINT `application_technology_stack_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_development_history` ADD CONSTRAINT `application_development_history_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_team_developers` ADD CONSTRAINT `application_team_developers_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `application_documents` ADD CONSTRAINT `application_documents_application_version_id_fkey` FOREIGN KEY (`application_version_id`) REFERENCES `application_versions`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
