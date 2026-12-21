<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppLogo from './components/AppLogo.vue'
import MainNav from './components/MainNav.vue'
import { useJournal } from './stores/journal.js'

const journal = useJournal()
const route = useRoute()
const router = useRouter()
journal.start()

const root = document.documentElement
const theme = ref(root.dataset.theme === 'dark' ? 'dark' : 'light')
const otherTheme = computed(() => (theme.value === 'dark' ? 'light' : 'dark'))
function switchTheme() {
  theme.value = otherTheme.value
  root.dataset.theme = theme.value
  try { localStorage.setItem('nifty-theme', theme.value) } catch { /* private window: the choice lasts until reload */ }
}

// On phones the menu sits after the page so it can stick to the bottom.
const phoneQuery = matchMedia('(max-width: 640px)')
const phone = ref(phoneQuery.matches)
const onPhone = (e) => { phone.value = e.matches }
phoneQuery.addEventListener('change', onPhone)
onBeforeUnmount(() => phoneQuery.removeEventListener('change', onPhone))

function pick(key, event) {
  journal[key] = event.target.value
  router.push({ name: route.name === 'trade' ? 'trades' : route.name }) // drops a month or day picked in another year
}
</script>

<template>
  <div class="app">
    <main v-if="!journal.user" class="signin">
      <span class="logo"><AppLogo /></span>
      <h1>Nifty Journal</h1>
      <p v-if="journal.user === undefined" class="dim">Checking your sign-in…</p>
      <template v-else>
        <p class="dim">Sign in with your Google account to see your trades.</p>
        <button class="btn" @click="journal.signIn">Sign in with Google</button>
        <p v-if="journal.error" class="err" role="alert">{{ journal.error }}</p>
      </template>
    </main>

    <template v-else>
      <header>
        <span class="logo"><AppLogo /><span class="name">Nifty Journal</span></span>
        <MainNav v-if="!phone" />
        <label class="yr">
          <span class="dim">Year</span>
          <select aria-label="Year" :value="journal.year" :disabled="['edit', 'new'].includes(route.name)" @change="pick('year', $event)">
            <option v-for="y in journal.years" :key="y">{{ y }}</option>
          </select>
        </label>
        <label v-if="journal.strategies.length > 1" class="yr st">
          <span class="dim">Strategy</span>
          <select aria-label="Strategy" :value="journal.strategy ?? ''" :disabled="['edit', 'new'].includes(route.name)" @change="pick('strategy', $event)">
            <option value="">All</option>
            <option v-for="s in journal.strategies" :key="s">{{ s }}</option>
          </select>
        </label>
        <button class="theme" :aria-label="`Switch to ${otherTheme} theme`" :title="`Switch to ${otherTheme} theme`" @click="switchTheme">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <template v-if="theme === 'dark'"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5" /></template>
            <path v-else d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />
          </svg>
        </button>
        <button class="link" @click="journal.signOut">Sign out</button>
      </header>

      <main v-if="journal.error" class="in">
        <section role="alert">
          <h2>Your trades could not be loaded</h2>
          <p style="margin: 8px 0 16px">{{ journal.error }}</p>
          <button class="btn" @click="journal.loadTrades">Try again</button>
        </section>
      </main>
      <main v-else-if="!journal.trades" class="in"><p class="dim" role="status">Loading your trades…</p></main>
      <RouterView v-else v-slot="{ Component }"><component :is="Component" :key="route.path" /></RouterView>

      <MainNav v-if="phone" />
    </template>
  </div>

  <div role="status">
    <div v-if="journal.toast" class="toast">
      <svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="13" fill="var(--upf)" /><path d="M7.500 13.500l3.500 3.500 7.500-8" fill="none" stroke="var(--card)" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round" /></svg>
      <span>{{ journal.toast }}</span>
    </div>
  </div>
</template>
