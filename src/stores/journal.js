import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import * as backend from '@backend'
import { isClosed, isRunning, istToday, normalizeTrade, startingEquity, strategyOf, tradeYear } from '../utils/calculations.js'

const MESSAGES = {
  'permission-denied': 'Firestore refused access for this Google account. Check the security rules or sign in with another account.',
  'not-found': 'This trade no longer exists in Firestore.',
  'already-exists': 'This trade is already in your journal, with the same entry time and contract.',
  stale: 'This trade changed in Firestore after you opened it. Copy anything you need, then go back and open it again.',
  unavailable: 'Could not reach Firestore. Check your connection and try again.',
}
const explain = (error) => MESSAGES[error.code] ?? `Something went wrong (${error.code ?? error.message}). Try again.`

// Matches the engine's timestamps: ISO text in IST.
export const istNow = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().replace('Z', '+05:30')

export const useJournal = defineStore('journal', () => {
  const user = ref() // undefined while checking, null when signed out
  const trades = shallowRef(null) // null while loading, otherwise in entry order
  const error = ref('')
  const pickedYear = ref(null)
  const pickedStrategy = ref(null) // null: all strategies
  const toast = ref('')
  let stopTrades, toastTimer

  const years = computed(() => {
    const list = [...new Set((trades.value ?? []).map(tradeYear))].sort().reverse()
    return list.length ? list : [istToday().slice(0, 4)]
  })
  const year = computed({
    get: () => (years.value.includes(pickedYear.value) ? pickedYear.value : years.value[0]),
    set: (value) => { pickedYear.value = value },
  })
  const allYearTrades = computed(() => (trades.value ?? []).filter((t) => tradeYear(t) === year.value))
  // Only the year's strategies, so a pick never leads to an empty year.
  const strategies = computed(() => [...new Set(allYearTrades.value.map(strategyOf))].sort())
  const strategy = computed({
    get: () => (strategies.value.includes(pickedStrategy.value) ? pickedStrategy.value : null),
    set: (value) => { pickedStrategy.value = value || null },
  })
  const yearTrades = computed(() => allYearTrades.value.filter((t) => !strategy.value || strategyOf(t) === strategy.value))
  const closed = computed(() => yearTrades.value.filter(isClosed))
  const running = computed(() => yearTrades.value.filter((t) => isRunning(t)))
  const missingExits = computed(() => yearTrades.value.filter((t) => !isClosed(t) && !isRunning(t)))
  const startEquity = computed(() => startingEquity(trades.value ?? [], year.value))

  function loadTrades() {
    stopTrades?.()
    trades.value = null
    error.value = ''
    if (!user.value) return
    stopTrades = backend.watchTrades(
      (docs) => {
        trades.value = docs.map((d) => normalizeTrade(d.id, d.data)).filter(Boolean)
          .sort((a, b) => a.entry_time.localeCompare(b.entry_time))
      },
      (e) => { error.value = explain(e) },
    )
  }

  const start = () => backend.watchUser((next) => { user.value = next; loadTrades() })

  async function signIn() {
    error.value = ''
    try {
      await backend.signIn()
    } catch (e) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return
      error.value =
        e.code === 'auth/popup-blocked' ? 'Your browser blocked the Google window. Allow pop-ups for this page and try again.'
        : e.code === 'auth/unauthorized-domain' ? 'This web address is not allowed yet. Add it in Firebase > Authentication > Settings > Authorized domains.'
        : explain(e)
    }
  }

  /** Throws an Error with a message for the user when the save fails. */
  async function save(id, fields, loadedVersion) {
    try {
      await backend.updateTrade(id, { ...fields, updated_at: istNow() }, loadedVersion)
    } catch (e) {
      throw new Error(explain(e), { cause: e })
    }
  }

  /** Same as save, for a trade the engine never recorded. */
  async function add(trade) {
    const now = istNow()
    try {
      await backend.createTrade({ ...trade, created_at: now, updated_at: now })
    } catch (e) {
      throw new Error(explain(e), { cause: e })
    }
  }

  function showToast(message) {
    clearTimeout(toastTimer)
    toast.value = message
    toastTimer = setTimeout(() => { toast.value = '' }, 6000)
  }

  return { user, trades, error, years, year, strategies, strategy, yearTrades, closed, running, missingExits, startEquity, toast, start, loadTrades, signIn, signOut: backend.signOut, save, add, showToast }
})
