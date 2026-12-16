import test from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
import { journeyTab, journeyTabQuery, stopTab, stopTabQuery } from './detailTabs.mjs'

const component = { render() {} }
function routerForDetails() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/journeys/:id', component },
      { path: '/stops/:id', component },
      { path: '/saved', component }
    ]
  })
}

function go(router, steps) {
  return new Promise((resolve, reject) => {
    const remove = router.afterEach((to, from, failure) => {
      remove()
      if (failure) reject(failure)
      else resolve(to)
    })
    router.go(steps)
  })
}

test('Back from a linked journey restores the original Details tab and date', async () => {
  const router = routerForDetails()
  await router.push('/saved')
  await router.push('/journeys/current?date=2026-12-16#header')
  const { query, hash } = router.currentRoute.value
  await router.replace({ query: journeyTabQuery(query, 'details'), hash })
  await router.push('/journeys/previous?date=2026-12-15')
  assert.equal(journeyTab(router.currentRoute.value.query), 'timeline')

  const back = await go(router, -1)
  assert.equal(back.params.id, 'current')
  assert.equal(back.query.date, '2026-12-16')
  assert.equal(back.hash, '#header')
  assert.equal(journeyTab(back.query), 'details')
  assert.equal((await go(router, -1)).path, '/saved')
  assert.equal(journeyTab((await go(router, 1)).query), 'details')
})

test('journeys default to Timeline and remove the tab parameter when returning to it', () => {
  for (const tab of [undefined, 'bad-value', ['map', 'details']]) {
    assert.equal(journeyTab({ tab }), 'timeline')
  }
  assert.equal(journeyTab({ tab: 'map' }), 'map')
  assert.deepEqual(journeyTabQuery({ tab: 'map', date: '2026-12-16' }, 'timeline'), { date: '2026-12-16' })
})

test('Back restores a stop’s Map tab without losing the dated Arrivals board', async () => {
  const router = routerForDetails()
  const board = { board: 'arrivals', datetime: '2026-12-16T12:30:00Z' }
  await router.push({ path: '/stops/cambridge', query: board })
  await router.replace({ query: stopTabQuery(router.currentRoute.value.query, 'map') })
  await router.push('/stops/ely')
  assert.equal(stopTab(router.currentRoute.value.query), 'departures')

  const back = await go(router, -1)
  assert.equal(stopTab(back.query), 'map')
  assert.deepEqual(stopTabQuery(back.query, 'arrivals'), board)
  assert.equal(stopTab(board), 'arrivals')
})
