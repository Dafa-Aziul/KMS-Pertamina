<script setup lang="ts">
import {
  Users,
  X,
  Search,
  UserPlus,
  Crown,
  Eye,
  Trash2,
  Loader2,
} from 'lucide-vue-next'
import EmptyState from '~/components/ui/EmptyState.vue'
import ConfirmModal from '~/components/ui/ConfirmModal.vue'
import { formatDate, initials } from '~/utils/format'

export interface AppMemberItem {
  user_id: string
  name: string
  email: string
  job_title?: string | null
  role_name?: string | null
  role_code?: string | null
  assigned_at?: string | null
}

export interface UserOptionItem {
  id: string
  name: string
  email: string
  job_title?: string | null
  role_name?: string | null
  role_code?: string | null
  division?: string | null
}

const props = defineProps<{
  open: boolean
  appId: string
  applicationName: string
  picId?: string | null
  members: AppMemberItem[]
  canManageMembers: boolean
  canEditApp: boolean
  userOptions: UserOptionItem[]
  initialSubModal?: 'add' | null
  initialRemoveMember?: AppMemberItem | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'updated'): void
  (e: 'load-user-options'): void
}>()

const { fetchApi } = useApi()
const toast = useToast()

const memberSearchQuery = ref('')
const isAddAppMemberOpen = ref(false)
const isSubmittingMembers = ref(false)
const addMemberError = ref('')
const userSearchQuery = ref('')
const selectedUserIds = ref<string[]>([])

const showRemoveMemberModal = ref(false)
const memberToRemove = ref<AppMemberItem | null>(null)
const isRemovingMember = ref(false)
const removeMemberError = ref('')

const showMemberDetailModal = ref(false)
const selectedMemberDetail = ref<AppMemberItem | null>(null)

const picConfirmMember = ref<AppMemberItem | null>(null)
const isUpdatingPic = ref(false)

const filteredMembers = computed(() => {
  const q = memberSearchQuery.value.trim().toLowerCase()
  if (!q) return props.members
  return props.members.filter((m) =>
    (m.name || '').toLowerCase().includes(q) ||
    (m.email || '').toLowerCase().includes(q) ||
    (m.job_title || '').toLowerCase().includes(q) ||
    (m.role_name || '').toLowerCase().includes(q) ||
    (m.role_code || '').toLowerCase().includes(q)
  )
})

const currentMemberUserIds = computed(() => new Set(props.members.map((m) => m.user_id)))

const availableUsers = computed(() => {
  const list = props.userOptions.filter((u) => !currentMemberUserIds.value.has(u.id))
  const q = userSearchQuery.value.trim().toLowerCase()
  if (!q) return list
  return list.filter((u) =>
    (u.name || '').toLowerCase().includes(q) ||
    (u.email || '').toLowerCase().includes(q) ||
    (u.job_title || '').toLowerCase().includes(q) ||
    (u.role_name || '').toLowerCase().includes(q) ||
    (u.division || '').toLowerCase().includes(q)
  )
})

const openAddAppMemberModal = () => {
  emit('load-user-options')
  selectedUserIds.value = []
  userSearchQuery.value = ''
  addMemberError.value = ''
  isAddAppMemberOpen.value = true
}

const toggleUserSelection = (userId: string) => {
  const idx = selectedUserIds.value.indexOf(userId)
  if (idx > -1) selectedUserIds.value.splice(idx, 1)
  else selectedUserIds.value.push(userId)
}

const selectAllAvailableUsers = () => {
  selectedUserIds.value = availableUsers.value.map((u) => u.id)
}

const clearSelectedUsers = () => {
  selectedUserIds.value = []
}

const handleAssignMembers = async () => {
  addMemberError.value = ''
  if (!selectedUserIds.value.length) {
    addMemberError.value = 'Pilih minimal satu pengguna untuk ditambahkan.'
    return
  }

  isSubmittingMembers.value = true
  try {
    await fetchApi<unknown>(`/applications/${props.appId}/users`, {
      method: 'POST',
      body: { user_ids: selectedUserIds.value },
    })
    const count = selectedUserIds.value.length
    toast.success('Berhasil', `${count} personil berhasil ditambahkan sebagai anggota aplikasi.`)
    isAddAppMemberOpen.value = false
    selectedUserIds.value = []
    emit('updated')
  } catch (err: any) {
    addMemberError.value = err?.message || 'Gagal menambahkan anggota aplikasi.'
  } finally {
    isSubmittingMembers.value = false
  }
}

const openRemoveMemberModal = (member: AppMemberItem) => {
  memberToRemove.value = member
  removeMemberError.value = ''
  showRemoveMemberModal.value = true
}

watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return
    memberSearchQuery.value = ''
    picConfirmMember.value = null
    if (props.initialSubModal === 'add' && props.canManageMembers) {
      openAddAppMemberModal()
    } else if (props.initialRemoveMember && props.canManageMembers) {
      openRemoveMemberModal(props.initialRemoveMember)
    }
  },
  { immediate: true }
)

const handleConfirmRemoveMember = async () => {
  if (!memberToRemove.value) return
  isRemovingMember.value = true
  removeMemberError.value = ''
  const target = memberToRemove.value
  try {
    await fetchApi<unknown>(`/applications/${props.appId}/users/${target.user_id}`, {
      method: 'DELETE',
    })
    toast.success('Berhasil', `${target.name} berhasil dikeluarkan dari aplikasi.`)
    showRemoveMemberModal.value = false
    memberToRemove.value = null
    emit('updated')
  } catch (err: any) {
    removeMemberError.value = err?.message || 'Gagal menghapus anggota aplikasi.'
  } finally {
    isRemovingMember.value = false
  }
}

const openMemberDetailModal = (member: AppMemberItem) => {
  selectedMemberDetail.value = member
  showMemberDetailModal.value = true
}

const confirmMakePic = async () => {
  if (!picConfirmMember.value || isUpdatingPic.value) return
  const target = picConfirmMember.value
  isUpdatingPic.value = true
  try {
    await fetchApi<unknown>(`/applications/${props.appId}`, {
      method: 'PUT',
      body: { pic_id: target.user_id },
    })
    toast.success('Berhasil', `${target.name} kini ditetapkan sebagai PIC Utama aplikasi.`)
    picConfirmMember.value = null
    emit('updated')
  } catch (err: any) {
    toast.error('Gagal Memperbarui PIC', err?.message || 'Gagal memperbarui PIC aplikasi.')
  } finally {
    isUpdatingPic.value = false
  }
}
</script>

<template>
  <div>
    <!-- Modal: Kelola anggota aplikasi -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="open"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="emit('close')"
        >
          <div class="kms-modal-panel w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
            <!-- Modal Header -->
            <div class="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0066b3] shrink-0">
                  <Users class="w-5 h-5" />
                </div>
                <div>
                  <h3 class="text-base font-bold text-slate-900">Kelola Anggota Aplikasi</h3>
                  <p class="text-xs text-slate-500 mt-0.5">
                    Daftar personel, hak akses peran KMS, dan penugasan PIC untuk <strong>{{ applicationName }}</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                @click="emit('close')"
                class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <X class="w-5 h-5" />
              </button>
            </div>

            <!-- Search & Action Toolbar -->
            <div class="pt-4 pb-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              <div class="relative flex-1 max-w-md">
                <Search class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  v-model="memberSearchQuery"
                  type="text"
                  placeholder="Cari nama, email, jabatan, atau peran..."
                  class="w-full h-10 pl-10 pr-8 rounded-xl border border-slate-200 bg-[#f8fafc] text-xs font-medium text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-[#0066b3] focus:bg-white focus:ring-2 focus:ring-blue-500/10"
                />
                <button
                  v-if="memberSearchQuery"
                  type="button"
                  @click="memberSearchQuery = ''"
                  class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X class="w-3.5 h-3.5" />
                </button>
              </div>

              <div class="flex items-center gap-2.5">
                <span class="text-xs text-slate-500 font-medium">
                  <strong>{{ filteredMembers.length }}</strong> dari <strong>{{ members.length }}</strong> personel
                </span>
                <button
                  v-if="canManageMembers"
                  type="button"
                  @click="openAddAppMemberModal"
                  class="button button-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
                >
                  <UserPlus class="w-3.5 h-3.5" />
                  <span>Tambah Anggota</span>
                </button>
              </div>
            </div>

            <!-- Inline Confirm Banner for Assign Primary PIC (replaces browser confirm()) -->
            <div
              v-if="picConfirmMember"
              class="mb-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0"
            >
              <div class="flex items-center gap-2 text-emerald-900">
                <Crown class="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Tetapkan <strong>{{ picConfirmMember.name }}</strong> sebagai <strong>PIC Utama</strong> aplikasi ini?
                </span>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  :disabled="isUpdatingPic"
                  @click="picConfirmMember = null"
                  class="button button-secondary text-xs h-8 px-3"
                >
                  Batal
                </button>
                <button
                  type="button"
                  :disabled="isUpdatingPic"
                  @click="confirmMakePic"
                  class="button button-primary text-xs h-8 px-3 flex items-center gap-1.5"
                >
                  <Loader2 v-if="isUpdatingPic" class="w-3.5 h-3.5 animate-spin" />
                  <span>{{ isUpdatingPic ? 'Menyimpan...' : 'Ya, Tetapkan PIC' }}</span>
                </button>
              </div>
            </div>

            <!-- Modal Body -->
            <div class="flex-1 overflow-y-auto min-h-0 pt-2 pb-4">
              <EmptyState
                v-if="!filteredMembers.length"
                :icon="Users"
                :title="memberSearchQuery ? 'Tidak ada personel yang sesuai' : 'Belum ada anggota tim terdaftar'"
                :description="memberSearchQuery ? 'Coba ubah kata kunci pencarian Anda.' : 'Aplikasi ini belum memiliki personel pengembang. Tambahkan anggota tim untuk mulai berkolaborasi.'"
              >
                <template v-if="!memberSearchQuery && canManageMembers" #action>
                  <button
                    type="button"
                    @click="openAddAppMemberModal"
                    class="button button-primary text-xs flex items-center gap-2 mt-2"
                  >
                    <UserPlus class="w-4 h-4" />
                    <span>Tambah Anggota Sekarang</span>
                  </button>
                </template>
              </EmptyState>

              <div v-else class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-slate-200 bg-white text-sm font-semibold text-slate-900 whitespace-nowrap">
                      <th class="py-3.5 px-4">Personel</th>
                      <th class="py-3.5 px-4">Jabatan</th>
                      <th class="py-3.5 px-4">Peran KMS</th>
                      <th class="py-3.5 px-4">Status Tim</th>
                      <th class="py-3.5 px-4">Ditugaskan Pada</th>
                      <th class="py-3.5 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody class="text-sm text-slate-800">
                    <tr
                      v-for="(member, index) in filteredMembers"
                      :key="member.user_id"
                      class="transition"
                      :class="index % 2 === 0 ? 'bg-slate-50/60 hover:bg-blue-50/40' : 'bg-white hover:bg-blue-50/40'"
                    >
                      <td class="py-3.5 px-4">
                        <div class="flex items-center gap-3">
                          <div
                            class="w-9 h-9 rounded-xl grid place-items-center font-bold text-xs shrink-0 shadow-2xs"
                            :class="member.user_id === picId ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-[#0066b3] border border-blue-100'"
                          >
                            {{ initials(member.name) }}
                          </div>
                          <div class="min-w-0">
                            <p class="font-bold text-slate-900 truncate">{{ member.name }}</p>
                            <p class="text-xs text-slate-500 truncate">{{ member.email }}</p>
                          </div>
                        </div>
                      </td>

                      <td class="py-3.5 px-4">
                        <span class="font-medium text-slate-700">{{ member.job_title || '–' }}</span>
                      </td>

                      <td class="py-3.5 px-4">
                        <span class="inline-flex items-center gap-1 px-3 py-0.5 rounded-[30px] text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs">
                          {{ member.role_name || member.role_code }}
                        </span>
                      </td>

                      <td class="py-3.5 px-4">
                        <span
                          v-if="member.user_id === picId"
                          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-[30px] text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs"
                        >
                          <Crown class="w-3.5 h-3.5 text-emerald-600" />
                          PIC Utama
                        </span>
                        <span
                          v-else
                          class="inline-flex items-center gap-1.5 px-3 py-1 rounded-[30px] text-xs font-semibold bg-blue-50 text-[#0066b3] border border-blue-100 shadow-2xs"
                        >
                          Anggota Tim
                        </span>
                      </td>

                      <td class="py-3.5 px-4 text-slate-500 text-xs">
                        {{ formatDate(member.assigned_at, true) }}
                      </td>

                      <td class="py-3.5 px-4 text-right">
                        <div class="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            @click="openMemberDetailModal(member)"
                            class="h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-[#0066b3] hover:bg-blue-50 transition cursor-pointer shadow-2xs grid place-items-center"
                            title="Lihat Detail Personel"
                          >
                            <Eye class="w-4 h-4" />
                          </button>

                          <button
                            v-if="canEditApp && member.user_id !== picId"
                            type="button"
                            @click="picConfirmMember = member"
                            class="h-8 w-8 rounded-lg border border-emerald-200 bg-white text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition cursor-pointer shadow-2xs grid place-items-center"
                            title="Tetapkan sebagai PIC Utama"
                          >
                            <Crown class="w-4 h-4" />
                          </button>

                          <button
                            v-if="canManageMembers && member.user_id !== picId"
                            type="button"
                            @click="openRemoveMemberModal(member)"
                            class="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition cursor-pointer shadow-2xs"
                            title="Keluarkan personel dari aplikasi"
                          >
                            <Trash2 class="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                          <span
                            v-else-if="member.user_id === picId"
                            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[30px] text-xs font-medium text-slate-400 bg-slate-100 border border-slate-200"
                            title="PIC Utama tidak dapat dihapus. Alihkan PIC terlebih dahulu."
                          >
                            Terkunci (PIC)
                          </span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Modal Footer -->
            <div class="pt-4 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <span class="text-xs text-slate-500">
                * Personel bertanda <strong>PIC Utama</strong> bertanggung jawab atas siklus persetujuan dan pengajuan versi aplikasi.
              </span>
              <button
                type="button"
                @click="emit('close')"
                class="button button-secondary text-xs px-4 py-2 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Modal: Tambah anggota aplikasi -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="isAddAppMemberOpen"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="isAddAppMemberOpen = false"
        >
          <div class="kms-modal-panel w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 class="text-base font-bold text-slate-900">Tambah Anggota Aplikasi</h3>
                <p class="text-xs text-slate-500 mt-0.5">Tugaskan personil sebagai pengembang atau kontributor aplikasi.</p>
              </div>
              <button type="button" @click="isAddAppMemberOpen = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
                <X class="w-4 h-4" />
              </button>
            </div>

            <div v-if="addMemberError" class="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {{ addMemberError }}
            </div>

            <div class="mt-4 relative">
              <Search class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                v-model="userSearchQuery"
                type="text"
                placeholder="Cari personil berdasarkan nama, email, atau jabatan..."
                class="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 bg-[#f8fafc] text-xs font-medium text-slate-800 outline-none focus:border-[#0066b3] focus:bg-white"
              />
              <button
                v-if="userSearchQuery"
                type="button"
                @click="userSearchQuery = ''"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X class="w-3.5 h-3.5" />
              </button>
            </div>

            <div class="mt-3 flex items-center justify-between text-xs text-slate-500">
              <span>Tersedia: <strong>{{ availableUsers.length }}</strong> personil</span>
              <div class="flex items-center gap-2">
                <button
                  v-if="availableUsers.length > 0"
                  type="button"
                  @click="selectAllAvailableUsers"
                  class="text-[11px] font-semibold text-[#0066b3] hover:underline cursor-pointer"
                >
                  Pilih Semua
                </button>
                <button
                  v-if="selectedUserIds.length > 0"
                  type="button"
                  @click="clearSelectedUsers"
                  class="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  Batal Pilih
                </button>
              </div>
            </div>

            <div class="mt-2 flex-1 overflow-y-auto max-h-72 border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
              <div
                v-if="!availableUsers.length"
                class="p-6 text-center text-xs text-slate-400"
              >
                {{ userSearchQuery ? 'Tidak ada personil yang sesuai pencarian.' : 'Seluruh personil yang tersedia sudah terdaftar sebagai anggota.' }}
              </div>
              <div
                v-for="u in availableUsers"
                :key="u.id"
                @click="toggleUserSelection(u.id)"
                class="p-3 px-4 flex items-center justify-between gap-3 hover:bg-blue-50/40 transition cursor-pointer"
                :class="{ 'bg-blue-50/70': selectedUserIds.includes(u.id) }"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <input
                    type="checkbox"
                    :checked="selectedUserIds.includes(u.id)"
                    class="w-4 h-4 rounded text-[#0066b3] focus:ring-blue-500 border-slate-300 pointer-events-none"
                  />
                  <div class="w-8 h-8 rounded-lg bg-blue-50 text-[#0066b3] font-bold text-xs grid place-items-center shrink-0">
                    {{ initials(u.name) }}
                  </div>
                  <div class="min-w-0">
                    <p class="text-xs font-bold text-slate-800 truncate">{{ u.name }}</p>
                    <p class="text-[11px] text-slate-500 truncate">{{ u.email }} • {{ u.job_title || 'Staf' }}</p>
                  </div>
                </div>
                <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 shrink-0">
                  {{ u.role_name || u.role_code }}
                </span>
              </div>
            </div>

            <div class="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
              <span class="text-xs font-semibold text-slate-600">
                <strong>{{ selectedUserIds.length }}</strong> personil dipilih
              </span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  @click="isAddAppMemberOpen = false"
                  class="button button-secondary text-xs"
                >
                  Batal
                </button>
                <button
                  type="button"
                  :disabled="!selectedUserIds.length || isSubmittingMembers"
                  @click="handleAssignMembers"
                  class="button button-primary text-xs flex items-center gap-2 disabled:opacity-50"
                >
                  <Loader2 v-if="isSubmittingMembers" class="w-3.5 h-3.5 animate-spin" />
                  <span>{{ isSubmittingMembers ? 'Menambahkan...' : `Tambahkan (${selectedUserIds.length})` }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Modal: Hapus anggota aplikasi -->
    <ConfirmModal
      :open="showRemoveMemberModal && Boolean(memberToRemove)"
      title="Keluarkan Anggota?"
      subtitle="Cabut penugasan personil dari aplikasi ini."
      confirm-label="Ya, Keluarkan Personil"
      loading-label="Mengeluarkan..."
      :loading="isRemovingMember"
      :error="removeMemberError"
      @close="showRemoveMemberModal = false"
      @confirm="handleConfirmRemoveMember"
    >
      <template v-if="memberToRemove">
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 mb-3 space-y-1.5">
          <div class="flex justify-between">
            <span class="text-slate-400">Nama Personil:</span>
            <strong class="text-slate-800">{{ memberToRemove.name }}</strong>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Email:</span>
            <span class="text-slate-600">{{ memberToRemove.email }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Jabatan:</span>
            <span class="text-slate-600">{{ memberToRemove.job_title || '–' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-slate-400">Peran Sistem:</span>
            <span class="font-mono font-bold text-[#0066b3]">{{ memberToRemove.role_name || memberToRemove.role_code }}</span>
          </div>
        </div>

        <p class="text-xs text-slate-500 leading-relaxed">
          Akun pengguna tidak akan dihapus dari sistem. Pengguna hanya tidak lagi memiliki akses penugasan khusus pada aplikasi <strong>{{ applicationName }}</strong>.
        </p>
      </template>
    </ConfirmModal>

    <!-- Modal: Detail anggota aplikasi -->
    <Teleport to="body">
      <Transition name="kms-modal">
        <div
          v-if="showMemberDetailModal && selectedMemberDetail"
          class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          @click.self="showMemberDetailModal = false"
        >
          <div class="kms-modal-panel w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 class="text-base font-bold text-slate-900">Informasi Anggota Tim</h3>
              <button type="button" @click="showMemberDetailModal = false" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition">
                <X class="w-4 h-4" />
              </button>
            </div>

            <div class="mt-4 flex items-center gap-4 p-4 rounded-xl bg-blue-50/50 border border-blue-100">
              <div class="w-12 h-12 rounded-2xl bg-[#0066b3] text-white font-bold text-base grid place-items-center shrink-0">
                {{ initials(selectedMemberDetail.name) }}
              </div>
              <div class="min-w-0">
                <h4 class="text-sm font-bold text-slate-900 truncate">{{ selectedMemberDetail.name }}</h4>
                <p class="text-xs text-slate-500 truncate">{{ selectedMemberDetail.email }}</p>
                <span
                  v-if="selectedMemberDetail.user_id === picId"
                  class="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800"
                >
                  <Crown class="w-3 h-3 text-emerald-700" /> PIC Utama Aplikasi
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-[#0066b3]"
                >
                  Anggota Tim Aplikasi
                </span>
              </div>
            </div>

            <div class="mt-4 space-y-2 text-xs">
              <div class="flex justify-between py-1.5 border-b border-slate-100">
                <span class="text-slate-400 font-medium">Jabatan:</span>
                <span class="text-slate-800 font-semibold">{{ selectedMemberDetail.job_title || '–' }}</span>
              </div>
              <div class="flex justify-between py-1.5 border-b border-slate-100">
                <span class="text-slate-400 font-medium">Peran Akun KMS:</span>
                <span class="font-mono font-bold text-[#0066b3]">{{ selectedMemberDetail.role_name || selectedMemberDetail.role_code }}</span>
              </div>
              <div class="flex justify-between py-1.5 border-b border-slate-100">
                <span class="text-slate-400 font-medium">Aplikasi:</span>
                <span class="text-slate-800 font-semibold">{{ applicationName }}</span>
              </div>
              <div class="flex justify-between py-1.5">
                <span class="text-slate-400 font-medium">Ditugaskan Pada:</span>
                <span class="text-slate-700">{{ formatDate(selectedMemberDetail.assigned_at, true) }}</span>
              </div>
            </div>

            <div class="flex items-center justify-between pt-4 mt-4 border-t border-slate-100">
              <button
                v-if="canManageMembers && selectedMemberDetail.user_id !== picId"
                type="button"
                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition cursor-pointer"
                @click="showMemberDetailModal = false; openRemoveMemberModal(selectedMemberDetail)"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Keluarkan dari Aplikasi</span>
              </button>
              <div v-else></div>
              <button
                type="button"
                class="button button-secondary text-xs"
                @click="showMemberDetailModal = false"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
