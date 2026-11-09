export interface NotificationItemDto {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  reference_type: string | null;
  reference_id: string | null;
  project_id: string | null;
  application_id: string | null;
  version_id: string | null;
  is_read: boolean;
  read_at: Date | null;
  actor: {
    id: string;
    name: string;
    job_title: string | null;
  } | null;
  created_at: Date;
}

export class NotificationMapper {
  static toNotificationDto(item: any): NotificationItemDto {
    return {
      id: item.id,
      user_id: item.user_id,
      type: item.type,
      title: item.title,
      message: item.message,
      reference_type: item.reference_type ?? null,
      reference_id: item.reference_id ?? null,
      project_id: item.project_id ?? null,
      application_id: item.application_id ?? null,
      version_id: item.version_id ?? null,
      is_read: Boolean(item.is_read),
      read_at: item.read_at ?? null,
      actor: item.actor
        ? {
            id: item.actor.id,
            name: item.actor.name,
            job_title: item.actor.job_title ?? null
          }
        : null,
      created_at: item.created_at
    };
  }
}

export default NotificationMapper;
