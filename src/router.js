import { createRouter, createWebHashHistory } from 'vue-router'
import OverviewView from './views/OverviewView.vue'
import CalendarView from './views/CalendarView.vue'
import TradesView from './views/TradesView.vue'
import AnalysisView from './views/AnalysisView.vue'
import TradeView from './views/TradeView.vue'
import TradeEditView from './views/TradeEditView.vue'

export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'overview', component: OverviewView },
    { path: '/calendar', name: 'calendar', component: CalendarView },
    { path: '/trades', name: 'trades', component: TradesView },
    { path: '/trades/new', name: 'new', component: TradeEditView },
    { path: '/trades/:id', name: 'trade', component: TradeView, props: true },
    { path: '/trades/:id/edit', name: 'edit', component: TradeEditView, props: true },
    { path: '/analysis', name: 'analysis', component: AnalysisView },
    { path: '/:rest(.*)', redirect: '/' },
  ],
  scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? undefined : { top: 0 }),
})
