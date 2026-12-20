<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import OptionTag from '../components/OptionTag.vue'
import PnlSum from '../components/PnlSum.vue'
import { CHARGES, isRunning, tradeYear } from '../utils/calculations.js'
import { clock, contract, dayMonth, rs } from '../utils/formatters.js'
import { blankForm, changes, newTrade, sameContract, toForm, totals, validate, validateNew } from '../utils/tradeForm.js'
import { istNow, useJournal } from '../stores/journal.js'

const props = defineProps({ id: { type: String, default: '' } }) // no id: add a new trade
const journal = useJournal()
const router = useRouter()

// The trade as it was when the form opened. Live updates must not move values while you type.
const adding = !props.id
const trade = adding ? {} : journal.trades.find((t) => t.id === props.id)
const editable = adding || (trade && !isRunning(trade))
if (trade && !adding) journal.year = tradeYear(trade)

const form = reactive(adding ? blankForm(journal.trades.at(-1)) : editable ? toForm(trade) : { charges: {} })
const untouched = JSON.stringify(form)
const problem = ref(null)
const saving = ref(false)
const formElement = ref()
const preview = computed(() => ([form.entry_price, form.exit_price, form.lot_size].includes('') ? null : totals(form, trade)))
const reasons = computed(() => [...new Set(journal.trades.map((t) => t.exit_reason).filter(Boolean))])
const strategies = computed(() => [...new Set(journal.trades.map((t) => t.strategy_name).filter(Boolean))])
const repeats = computed(() => (adding ? sameContract(form, journal.trades) : []))
const invalid = (field) => (problem.value?.field === field ? true : null)
const back = adding ? { name: 'trades' } : { name: 'trade', params: { id: props.id } }

let saved = false
onBeforeRouteLeave(() => saved || JSON.stringify(form) === untouched || window.confirm('Leave without saving your changes?'))

async function save() {
  problem.value = adding ? validateNew(form, istNow()) : validate(form)
  if (problem.value) {
    await nextTick()
    formElement.value.elements.namedItem(problem.value.field).focus()
    return
  }
  const fields = adding ? newTrade(form) : changes(form, trade)
  if (Object.keys(fields).length) {
    saving.value = true
    try {
      await (adding ? journal.add(fields) : journal.save(props.id, fields, trade.updated_at ?? null))
    } catch (e) {
      problem.value = { message: `Not saved. ${e.message}` }
      return
    } finally {
      saving.value = false
    }
    journal.showToast(`${dayMonth(form.entry_time)}, ${contract(adding ? form : trade)} ${adding ? 'added' : 'saved'}. Net P&L ${rs(preview.value.net, 2, true).replace('₹', '\u2060₹')}`) // \u2060 keeps the sign and amount on one line
  } else {
    journal.showToast('Nothing to save, no values changed')
  }
  saved = true
  if (adding) journal.year = form.entry_time.slice(0, 4) // so the list shows the trade just added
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

    <form v-else ref="formElement" class="form" novalidate @input="problem = null" @submit.prevent="save">
      <div>
        <template v-if="adding">
          <h1>Add a trade</h1>
          <p class="dim">For a closed trade the engine did not record. Take the details from your contract note.</p>
        </template>
        <template v-else>
          <h1>Edit {{ trade.strike }} <OptionTag :type="trade.option_type" /></h1>
          <p class="dim">The contract and entry conditions stay as {{ trade.source === 'manual' ? 'you added them' : 'the engine recorded them' }}.</p>
        </template>
      </div>
      <fieldset v-if="adding" :disabled="saving">
        <legend>Contract</legend>
        <label>Strike<input v-model="form.strike" name="strike" type="number" step="50" min="0" inputmode="numeric" :aria-invalid="invalid('strike')" /><span v-if="invalid('strike')" class="err" role="alert">{{ problem.message }}</span></label>
        <label>Option type
          <select v-model="form.option_type" name="option_type" :aria-invalid="invalid('option_type')">
            <option value="" disabled>Choose</option><option value="CE">CE (call)</option><option value="PE">PE (put)</option>
          </select>
          <span v-if="invalid('option_type')" class="err" role="alert">{{ problem.message }}</span>
        </label>
        <label>Account
          <select v-model="form.live_trade" name="live_trade"><option :value="true">Live</option><option :value="false">Paper</option></select>
        </label>
        <label style="grid-column: 1 / -1">Strategy<input v-model="form.strategy_name" name="strategy_name" list="strategies" :aria-invalid="invalid('strategy_name')" /><span v-if="invalid('strategy_name')" class="err" role="alert">{{ problem.message }}</span></label>
        <datalist id="strategies"><option v-for="s in strategies" :key="s" :value="s" /></datalist>
      </fieldset>
      <fieldset :disabled="saving">
        <legend>Entry</legend>
        <label>Time (IST)<input v-model="form.entry_time" name="entry_time" type="datetime-local" :aria-invalid="invalid('entry_time')" /><span v-if="invalid('entry_time')" class="err" role="alert">{{ problem.message }}</span></label>
        <label>Premium<input v-model="form.entry_price" name="entry_price" type="number" step="any" min="0" inputmode="decimal" :aria-invalid="invalid('entry_price')" /><span v-if="invalid('entry_price')" class="err" role="alert">{{ problem.message }}</span></label>
        <label>Quantity<input v-model="form.lot_size" name="lot_size" type="number" step="1" min="1" inputmode="numeric" :aria-invalid="invalid('lot_size')" /><span v-if="invalid('lot_size')" class="err" role="alert">{{ problem.message }}</span></label>
      </fieldset>
      <fieldset :disabled="saving">
        <legend>Exit</legend>
        <label>Time (IST)<input v-model="form.exit_time" name="exit_time" type="datetime-local" :aria-invalid="invalid('exit_time')" /><span v-if="invalid('exit_time')" class="err" role="alert">{{ problem.message }}</span></label>
        <label>Premium<input v-model="form.exit_price" name="exit_price" type="number" step="any" min="0" inputmode="decimal" :aria-invalid="invalid('exit_price')" /><span v-if="invalid('exit_price')" class="err" role="alert">{{ problem.message }}</span></label>
        <label>Reason<input v-model="form.exit_reason" name="exit_reason" list="reasons" /></label>
        <datalist id="reasons"><option v-for="r in reasons" :key="r" :value="r" /></datalist>
      </fieldset>
      <fieldset :disabled="saving">
        <legend>Charges</legend>
        <p class="dim sm" style="grid-column: 1 / -1">Only brokerage is required. Leave the others blank if you don't have them.</p>
        <label v-for="[key, label] in CHARGES" :key="key">{{ label }}<input v-model="form.charges[key]" :name="key" type="number" step="any" min="0" inputmode="decimal" :aria-invalid="invalid(key)" /><span v-if="invalid(key)" class="err" role="alert">{{ problem.message }}</span></label>
      </fieldset>
      <div aria-live="polite">
        <PnlSum v-if="preview" v-bind="preview" />
        <p v-else class="dim">Enter the premiums and quantity to see the P&amp;L.</p>
      </div>
      <div v-if="repeats.length" class="alert" role="status">
        <p>
          <b>You already have this contract on this day.</b>
          <template v-for="t in repeats" :key="t.id">
            {{ ' ' }}<RouterLink style="text-decoration: underline" :to="{ name: 'trade', params: { id: t.id } }">{{ contract(t) }} at {{ clock(t.entry_time) }}{{ t.pnl == null ? ', no exit recorded' : '' }}</RouterLink>.
          </template>
          Add a new trade only if this is a separate one.
        </p>
      </div>
      <p class="err" role="alert">{{ problem?.field ? '' : problem?.message }}</p>
      <div class="acts">
        <button class="btn" :disabled="saving">{{ saving ? 'Saving…' : adding ? 'Add trade' : 'Save changes' }}</button>
        <RouterLink class="ghost" :to="back">Cancel</RouterLink>
      </div>
    </form>
  </main>
</template>
