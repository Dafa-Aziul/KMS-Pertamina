export function canUserActOnApprovalItem(
  item: any,
  userId?: string | null,
  fallbackPicId?: string | null,
  versionStatusOverride?: string | null
): boolean {
  if (!userId || !item || !item.approval_progress) return false
  const status = versionStatusOverride ?? item.status
  if (status !== 'IN_REVIEW') return false
  if (!item.approval_progress.can_act_now) return false

  const currentTier = item.approval_progress.current_pending_tier
  if (!currentTier) return false

  // Strict explicit assignment verification (no role/Super Admin bypass)
  if (currentTier === 'PIC') return (item.application?.pic_id || fallbackPicId) === userId
  if (currentTier === 'PIC_PROJECT') return item.application?.pic_project_id === userId
  if (currentTier === 'MANAGER') return item.application?.manager_id === userId
  if (currentTier === 'VP') return item.application?.vp_id === userId

  return false
}
