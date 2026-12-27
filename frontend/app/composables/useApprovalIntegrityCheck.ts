import { ref } from 'vue'
import { useApi } from '~/composables/useApi'

export interface TamperWarning {
  snapshotMatch: boolean
  allFilesIntact: boolean
  message: string
}

export function useApprovalIntegrityCheck() {
  const { fetchApi } = useApi()
  const isCheckingIntegrity = ref(false)
  const tamperWarning = ref<TamperWarning | null>(null)

  const resetIntegrityCheck = () => {
    isCheckingIntegrity.value = false
    tamperWarning.value = null
  }

  const checkIntegrityForTier = async (versionId?: string | null, tier?: string | null) => {
    resetIntegrityCheck()
    if (!versionId || !tier || tier === 'PIC') return

    isCheckingIntegrity.value = true
    try {
      const res = await fetchApi<any>(`/approvals/${versionId}/verify?notify=false`)
      const data = res?.data
      if (data && data.is_verified === false) {
        const snapshotMatch = data.cryptographic_check?.snapshot_match !== false
        const allFilesIntact = data.physical_documents_check?.all_files_intact !== false
        tamperWarning.value = {
          snapshotMatch,
          allFilesIntact,
          message:
            'Peringatan Keamanan: Terdeteksi perubahan pada snapshot dokumentasi atau berkas fisik sejak persetujuan tier sebelumnya. Persetujuan ditahan—silakan tolak versi ini atau periksa tab Audit Kriptografi.',
        }
      }
    } catch {
      // If user lacks APPROVAL_VERIFY_INTEGRITY (403) or network fails,
      // backend processApprovalAction still enforces the authoritative guard.
    } finally {
      isCheckingIntegrity.value = false
    }
  }

  const setTamperWarningFromError = (err: any) => {
    const code = err?.code || err?.data?.error_code || err?.error_code || err?.errorConstant
    if (code !== 'TAMPER_DETECTED') return false

    const details = err?.data?.details || err?.details || {}
    tamperWarning.value = {
      snapshotMatch: details.snapshot_match !== false,
      allFilesIntact: details.all_files_intact !== false,
      message:
        err?.message ||
        'Terdeteksi ketidaksesuaian sidik jari kriptografi (TAMPER_DETECTED). Persetujuan tidak dapat dilanjutkan.',
    }
    return true
  }

  return {
    isCheckingIntegrity,
    tamperWarning,
    resetIntegrityCheck,
    checkIntegrityForTier,
    setTamperWarningFromError,
  }
}
