<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import OptionTag from '../components/OptionTag.vue'
import PnlSum from '../components/PnlSum.vue'
import { CHARGES, isRunning, tradeYear } from '../utils/calculations.js'
import { contract, dayMonth, rs } from '../utils/formatters.js'
import { changes, toForm, totals, validate } from '../utils/tradeForm.js'
import { useJournal } from '../stores/journal.js'

const props = defineProps({ id: { type: String, required: true } })
const journal = useJournal()
const router = useRouter()

// The trade as it was when the form opened. Live updates must not move values while you type.
const trade = journal.trades.find((t) => t.id === props.id)
const editable = trade && !isRunning(trade)
if (trade) journal.year = tradeYear(trade)

const form = reactive(editable ? toForm(trade) : { charges: {} })
const untouched = JSON.stringify(form)
const problem = ref(null)
const saving = ref(false)
const formElement = ref()
const preview = computed(() => (form.exit_price === '' ? null : totals(form, trade)))
const reasons = computed(() => [...new Set(journal.trades.map((t) => t.exit_reason).filter(Boolean))])
const invalid = (field) => (problem.value?.field === field ? true : null)
const back = { name: 'trade', params: { id: props.id } }

let saved = false
onBeforeRouteLeave(() => saved || JSON.stringify(form) === untouched || window.confirm('Leave without saving your changes?'))

async function save() {
  problem.value = validate(form)
  if (problem.value) {
    await nextTick()
    formElement.value.elements[problem.value.field].focus()
    return
  }
  const fields = changes(form, trade)
  if (Object.keys(fields).length) {
    saving.value = true
    try {
      await journal.save(props.id, fields, trade.updated_at ?? null)
    } catch (e) {
      problem.value = { message: `Not saved. ${e.message}` }
      return
    } finally {
      saving.value = false
    }
    journal.showToast(`${dayMonth(form.entry_time)}, ${contract(trade)} saved. Net P&L ${rs(preview.value.net, 2, true).replace('₹', '\u2060₹')}`) // \u2060 keeps the sign and amount on one line
  } else {
    journal.showToast('Nothing to save, no values changed')
  }
  saved = true
  router.replace(back)
}
</script>

<template>
  <main class="in">
    <section v-if="!editable">
      <h2>{{ trade ? 'This trade is still open' : 'Trade not found' }}</h2>
      <p style="margin: 8px 0 16px">{{ trade ? 'The engine records the exit when it closes the trade. You can edit it after that.' : 'It may have been removed from Firestore.' }}</p>
      <RouterLink class="btn" :to="trade ? back : { name: 'trades' }">{{ trade ? 'Back to the trade' : 'All trades' }}</RouterLink>
    </section>

    <form v-else ref="formElement" class="form" novalidate @submit.prevent="save">
      <div>
        <h1>Edit {{ trade.strike }} <OptionTag :type="trade.option_type" /></h1>
        <p class="dim">The contract and entry conditions stay as the engine recorded them.</p>
      </div>
      <fieldset :disabled="saving">
        <legend>Entry</legend>
        <label>Time (IST)<input v-model="form.entry_time" name="entry_time" type="datetime-local" :aria-invalid="invalid('entry_time')" /></label>
        <label>Premium<input v-model="form.entry_price" name="entry_price" type="number" step="any" min="0" inputmode="decimal" :aria-invalid="invalid('entry_price')" /></label>
        <label>Quantity<input v-model="form.lot_size" name="lot_size" type="number" step="1" min="1" inputmode="numeric" :aria-invalid="invalid('lot_size')" /></label>
      </fieldset>
      <fieldset :disabled="saving">
        <legend>Exit</legend>
        <label>Time (IST)<input v-model="form.exit_time" name="exit_time" type="datetime-local" :aria-invalid="invalid('exit_time')" /></label>
        <label>Premium<input v-model="form.exit_price" name="exit_price" type="number" step="any" min="0" inputmode="decimal" :aria-invalid="invalid('exit_price')" /></label>
        <label>Reason<input v-model="form.exit_reason" name="exit_reason" list="reasons" /></label>
        <datalist id="reasons"><option v-for="r in reasons" :key="r" :value="r" /></datalist>
      </fieldset>
      <fieldset :disabled="saving">
        <legend>Charges</legend>
        <p class="dim sm" style="grid-column: 1 / -1">Only brokerage is required. Leave the others blank if you don't have them.</p>
        <label v-for="[key, label] in CHARGES" :key="key">{{ label }}<input v-model="form.charges[key]" :name="key" type="number" step="any" min="0" inputmode="decimal" :aria-invalid="invalid(key)" /></label>
      </fieldset>
      <div aria-live="polite">
        <PnlSum v-if="preview" v-bind="preview" />
        <p v-else class="dim">Enter the exit premium to see the P&amp;L.</p>
      </div>
      <p class="err" role="alert">{{ problem?.message }}</p>
      <div class="acts">
        <button class="btn" :disabled="saving">{{ saving ? 'Saving…' : 'Save changes' }}</button>
        <RouterLink class="ghost" :to="back">Cancel</RouterLink>
      </div>
    </form>
  </main>
</template>
