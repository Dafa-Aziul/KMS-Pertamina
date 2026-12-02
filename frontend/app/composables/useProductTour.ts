import { nextTick, watch } from 'vue'
import { driver, type Driver, type DriveStep } from 'driver.js'
import { resolveTourKeyFromPath, TOUR_REGISTRY } from '~/config/tours'
import type {
  PageTourContext,
  TourContext,
  TourInteractivePanel,
  TourKey,
  TourStepDefinition,
} from '~/types/tour'

const STORAGE_PREFIX = 'kms_tour_seen_v1'

let activeDriver: Driver | null = null
let autoTourTimer: ReturnType<typeof setTimeout> | null = null
let panelSyncTimer: ReturnType<typeof setTimeout> | null = null
let panelRefreshTimer: ReturnType<typeof setTimeout> | null = null
let stopPanelWatcher: (() => void) | null = null

function clearTourTimers(): void {
  if (autoTourTimer) {
    clearTimeout(autoTourTimer)
    autoTourTimer = null
  }
  if (panelSyncTimer) {
    clearTimeout(panelSyncTimer)
    panelSyncTimer = null
  }
  if (panelRefreshTimer) {
    clearTimeout(panelRefreshTimer)
    panelRefreshTimer = null
  }
}

function cleanupPanelWatcher(): void {
  if (stopPanelWatcher) {
    stopPanelWatcher()
    stopPanelWatcher = null
  }
}

export function destroyActiveTourInstance(): void {
  clearTourTimers()
  cleanupPanelWatcher()
  if (!activeDriver) return
  const instance = activeDriver
  activeDriver = null
  try {
    instance.destroy()
  } catch {
    // ignore if already destroyed
  }
}

function getStorageKey(userId: string, tourKey: TourKey): string {
  return `${STORAGE_PREFIX}:${userId}:${tourKey}`
}

function hasSeenTourLocal(userId: string, tourKey: TourKey): boolean {
  if (!import.meta.client) return true
  try {
    return window.localStorage.getItem(getStorageKey(userId, tourKey)) === '1'
  } catch {
    return false
  }
}

function markTourSeenLocal(userId: string, tourKey: TourKey): void {
  if (!import.meta.client) return
  try {
    window.localStorage.setItem(getStorageKey(userId, tourKey), '1')
  } catch {
    // ignore storage quota or private mode errors
  }
}

function isVisibleDomElement(el: HTMLElement | null): boolean {
  if (!import.meta.client || !el) return false
  const style = window.getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false
  }
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

function isElementVisible(selector: string): boolean {
  if (!import.meta.client) return false
  return isVisibleDomElement(document.querySelector(selector) as HTMLElement | null)
}

function resolveText(
  value: string | ((ctx: TourContext) => string),
  ctx: TourContext
): string {
  return typeof value === 'function' ? value(ctx) : value
}

function getPanelSyncDelay(panel: TourInteractivePanel, isOpening: boolean): number {
  if (panel === 'ai-chat') {
    return isOpening ? 220 : 140
  }
  return 80
}

export function useProductTour() {
  const route = useRoute()
  const { fetchApi } = useApi()
  const { user, isSuperAdmin, hasPermission } = useAuth()
  const pageContext = useState<PageTourContext>('kms_page_tour_context', () => ({}))

  const hasSeenTour = (userId: string, tourKey: TourKey): boolean => {
    if (!import.meta.client) return true
    const serverTours = user.value?.completed_tours
    if (Array.isArray(serverTours) && serverTours.includes(tourKey)) {
      return true
    }
    return hasSeenTourLocal(userId, tourKey)
  }

  const markTourSeen = (userId: string, tourKey: TourKey): void => {
    markTourSeenLocal(userId, tourKey)
    const current = Array.isArray(user.value?.completed_tours) ? user.value!.completed_tours : []
    const alreadySavedOnServer = current.includes(tourKey)
    if (user.value && !alreadySavedOnServer) {
      user.value = {
        ...user.value,
        completed_tours: [...current, tourKey],
      }
    }
    if (!alreadySavedOnServer) {
      fetchApi('/auth/tour-progress', {
        method: 'PATCH',
        body: { action: 'complete', tour_key: tourKey },
      }).catch(() => {
        // Fallback already persisted in localStorage
      })
    }
  }

  const isSearchOpen = useState<boolean>('kms_header_search_open', () => false)
  const isNotifOpen = useState<boolean>('kms_header_notif_open', () => false)
  const isProfileOpen = useState<boolean>('kms_header_profile_open', () => false)
  const isAiChatOpen = useState<boolean>('kms_ai_chat_open', () => false)

  const isPanelCurrentlyOpen = (panel?: TourInteractivePanel | null): boolean => {
    if (panel === 'header-search') return isSearchOpen.value
    if (panel === 'notifications') return isNotifOpen.value
    if (panel === 'profile') return isProfileOpen.value
    if (panel === 'ai-chat') return isAiChatOpen.value
    return false
  }

  const closeAllInteractivePanels = () => {
    isSearchOpen.value = false
    isNotifOpen.value = false
    isProfileOpen.value = false
    isAiChatOpen.value = false
  }

  const isBlockingOverlayOpen = (): boolean => {
    if (!import.meta.client) return false
    if (document.querySelector('[role="dialog"], .kms-modal-panel')) {
      return true
    }
    return Boolean(
      isAiChatOpen.value ||
      isNotifOpen.value ||
      isProfileOpen.value ||
      isSearchOpen.value
    )
  }

  const setPageTourContext = (ctx: PageTourContext) => {
    pageContext.value = { ...ctx }
  }

  const clearPageTourContext = () => {
    pageContext.value = {}
  }

  const buildContext = (override?: PageTourContext): TourContext => {
    const merged: PageTourContext = {
      ...pageContext.value,
      ...override,
    }
    return {
      user: user.value,
      role: user.value?.role || '',
      isSuperAdmin: isSuperAdmin.value,
      hasPermission,
      appUserAccess: merged.appUserAccess ?? null,
      versionStatus: merged.versionStatus ?? null,
      isVersionEditable: Boolean(merged.isVersionEditable),
      canSubmit: Boolean(merged.canSubmit),
      canCreateNewVersion: Boolean(merged.canCreateNewVersion),
    }
  }

  const destroyActiveTour = () => {
    if (activeDriver) {
      closeAllInteractivePanels()
    }
    destroyActiveTourInstance()
  }

  const resolveStepEntries = (
    tourKey: TourKey,
    ctx: TourContext
  ): { defs: TourStepDefinition[]; steps: DriveStep[] } => {
    const definitions: TourStepDefinition[] = TOUR_REGISTRY[tourKey] || []
    const defs = definitions.filter(
      (step) => (!step.when || step.when(ctx)) && isElementVisible(step.element)
    )
    const steps: DriveStep[] = defs.map((step) => {
      if (step.panelElement && step.interactivePanel) {
        const panelSelector = step.panelElement
        const panelType = step.interactivePanel
        return {
          element: () => {
            if (isPanelCurrentlyOpen(panelType)) {
              const panelEl = document.querySelector(panelSelector) as HTMLElement | null
              if (isVisibleDomElement(panelEl)) {
                return panelEl!
              }
            }
            return document.querySelector(step.element) as HTMLElement
          },
          allowedElements: [step.element, panelSelector],
          focus: 'none',
          popover: {
            title: resolveText(step.title, ctx),
            description: resolveText(step.description, ctx),
            side: step.side,
            align: step.align,
          },
        }
      }

      return {
        element: step.element,
        popover: {
          title: resolveText(step.title, ctx),
          description: resolveText(step.description, ctx),
          side: step.side,
          align: step.align,
        },
      }
    })
    return { defs, steps }
  }

  const schedulePanelRefresh = (driverInstance: Driver) => {
    if (panelRefreshTimer) {
      clearTimeout(panelRefreshTimer)
    }
    panelRefreshTimer = setTimeout(() => {
      panelRefreshTimer = null
      if (activeDriver === driverInstance && driverInstance.isActive()) {
        driverInstance.refresh()
      }
    }, 180)
  }

  const startTour = (
    tourKey: TourKey,
    options: { force?: boolean; context?: PageTourContext } = {}
  ): boolean => {
    if (!import.meta.client) return false
    const userId = user.value?.id
    if (!userId) return false

    if (!options.force && hasSeenTour(userId, tourKey)) {
      return false
    }

    const ctx = buildContext(options.context)
    const { defs: resolvedDefs, steps } = resolveStepEntries(tourKey, ctx)
    if (!steps.length) return false

    destroyActiveTour()
    closeAllInteractivePanels()

    const driverInstance = driver({
      showProgress: true,
      animate: true,
      smoothScroll: true,
      allowClose: true,
      overlayColor: '#0f172a',
      overlayOpacity: 0.36,
      stagePadding: 4,
      stageRadius: 16,
      popoverOffset: 14,
      popoverClass: 'kms-driver-popover',
      nextBtnText: 'Lanjut',
      prevBtnText: 'Kembali',
      doneBtnText: 'Selesai',
      closeBtnLabel: 'Tutup panduan',
      progressText: '{{current}} dari {{total}}',
      steps,
      onPopoverRender: (popover, opts) => {
        const total = resolvedDefs.length
        const currentIdx = opts.state.activeIndex ?? 0
        const currentStepNum = Math.min(currentIdx + 1, total)
        const isLastStep = currentIdx >= total - 1
        const pct = total > 0 ? Math.round((currentStepNum / total) * 100) : 100

        popover.wrapper.classList.toggle('kms-tour-last-step', isLastStep)

        // Functional top progress hairline (replaces static decorative top border)
        let progressBar = popover.wrapper.querySelector('.kms-tour-progress-bar') as HTMLElement | null
        if (!progressBar) {
          progressBar = document.createElement('div')
          progressBar.className = 'kms-tour-progress-bar'
          progressBar.setAttribute('aria-hidden', 'true')
          const fill = document.createElement('div')
          fill.className = 'kms-tour-progress-fill'
          progressBar.appendChild(fill)
          popover.wrapper.prepend(progressBar)
        }
        const fillEl = progressBar.querySelector('.kms-tour-progress-fill') as HTMLElement | null
        if (fillEl) {
          fillEl.style.width = `${pct}%`
        }

        // Subtle "Lewati" (Skip) action beside progress text on non-final steps
        const existingSkip = popover.footer.querySelector('.kms-tour-skip-btn') as HTMLButtonElement | null
        if (existingSkip) {
          existingSkip.remove()
        }

        if (!isLastStep && total > 1) {
          const skipBtn = document.createElement('button')
          skipBtn.type = 'button'
          skipBtn.className = 'kms-tour-skip-btn'
          skipBtn.textContent = 'Lewati'
          skipBtn.setAttribute('aria-label', 'Lewati panduan')
          skipBtn.addEventListener('click', () => {
            markTourSeen(userId, tourKey)
            driverInstance.destroy()
          })
          popover.progress.insertAdjacentElement('afterend', skipBtn)
        }
      },
      onNextClick: (_el, _step, opts) => {
        closeAllInteractivePanels()
        const idx = opts.state.activeIndex ?? 0
        if (idx >= resolvedDefs.length - 1) {
          markTourSeen(userId, tourKey)
          driverInstance.destroy()
          return
        }
        driverInstance.moveNext()
      },
      onPrevClick: (_el, _step, opts) => {
        closeAllInteractivePanels()
        const idx = opts.state.activeIndex ?? 0
        if (idx <= 0) return
        driverInstance.movePrevious()
      },
      onDestroyed: (_el, _step, opts) => {
        if (panelSyncTimer) {
          clearTimeout(panelSyncTimer)
          panelSyncTimer = null
        }
        if (panelRefreshTimer) {
          clearTimeout(panelRefreshTimer)
          panelRefreshTimer = null
        }
        cleanupPanelWatcher()
        closeAllInteractivePanels()
        if (opts?.reason !== 'api' && opts?.reason !== 'replaced') {
          markTourSeen(userId, tourKey)
        }
        if (activeDriver === driverInstance) {
          activeDriver = null
        }
      },
    })

    stopPanelWatcher = watch(
      [isSearchOpen, isNotifOpen, isProfileOpen, isAiChatOpen],
      async () => {
        if (activeDriver !== driverInstance || !driverInstance.isActive()) return
        const activeIdx = driverInstance.getActiveIndex()
        if (activeIdx === undefined) return
        const activeDef = resolvedDefs[activeIdx]
        if (!activeDef?.interactivePanel || !activeDef.panelElement) return

        const panel = activeDef.interactivePanel
        const nowOpen = isPanelCurrentlyOpen(panel)

        if (panelSyncTimer) {
          clearTimeout(panelSyncTimer)
          panelSyncTimer = null
        }
        if (panelRefreshTimer) {
          clearTimeout(panelRefreshTimer)
          panelRefreshTimer = null
        }

        await nextTick()
        if (activeDriver !== driverInstance || !driverInstance.isActive()) return

        panelSyncTimer = setTimeout(() => {
          panelSyncTimer = null
          if (
            activeDriver !== driverInstance ||
            !driverInstance.isActive() ||
            driverInstance.getActiveIndex() !== activeIdx
          ) {
            return
          }
          driverInstance.moveTo(activeIdx)
          if (nowOpen) {
            schedulePanelRefresh(driverInstance)
          }
        }, getPanelSyncDelay(panel, nowOpen))
      }
    )

    activeDriver = driverInstance
    driverInstance.drive(0)
    return true
  }

  const triggerAutoTour = async (
    tourKey: TourKey,
    context?: PageTourContext
  ): Promise<void> => {
    if (!import.meta.client) return
    const userId = user.value?.id
    if (!userId || hasSeenTour(userId, tourKey)) return

    if (autoTourTimer) {
      clearTimeout(autoTourTimer)
      autoTourTimer = null
    }

    await nextTick()

    autoTourTimer = setTimeout(() => {
      autoTourTimer = null
      if (!user.value?.id) return
      if (activeDriver?.isActive()) return
      if (isBlockingOverlayOpen()) return
      if (resolveTourKeyFromPath(route.path) !== tourKey) return

      startTour(tourKey, { force: false, context })
    }, 450)
  }

  const startCurrentPageTour = (): boolean => {
    if (!import.meta.client) return false
    const tourKey = resolveTourKeyFromPath(route.path)
    const started = startTour(tourKey, { force: true })
    if (!started && tourKey !== 'global') {
      return startTour('global', { force: true })
    }
    return started
  }

  const resetAllTours = async (): Promise<number> => {
    if (!import.meta.client) return 0
    const userId = user.value?.id
    if (!userId) return 0

    const prefix = `${STORAGE_PREFIX}:${userId}:`
    let removed = 0
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i)
        if (k && k.startsWith(prefix)) {
          keysToRemove.push(k)
        }
      }
      for (const k of keysToRemove) {
        window.localStorage.removeItem(k)
        removed++
      }
    } catch {
      // ignore storage errors
    }

    if (user.value) {
      user.value = {
        ...user.value,
        completed_tours: [],
      }
    }

    try {
      await fetchApi('/auth/tour-progress', {
        method: 'PATCH',
        body: { action: 'reset' },
      })
    } catch {
      // ignore network errors during reset
    }

    return removed
  }

  const useAutoTourOnReady = (
    tourKey: TourKey,
    isReady: () => boolean,
    getContext?: () => PageTourContext
  ): void => {
    let triggered = false
    watch(
      isReady,
      (ready) => {
        if (!triggered && ready) {
          triggered = true
          triggerAutoTour(tourKey, getContext?.())
        }
      },
      { immediate: true }
    )
  }

  return {
    setPageTourContext,
    clearPageTourContext,
    destroyActiveTour,
    startTour,
    triggerAutoTour,
    useAutoTourOnReady,
    startCurrentPageTour,
    resetAllTours,
  }
}
