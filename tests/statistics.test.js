import test from 'node:test'
import assert from 'node:assert/strict'
import {getStatistics} from '../src/scripts/statistics.js'
import {resetHabitStats, setCompletion} from '../src/scripts/domain.js'
import {parseDateKeyToDate} from '../src/scripts/utils.js'

const makeHabit = (date, completions = []) => ({
    createdAt: date + 'T12:00:00',
    completions,
})

test('four weeks cross the year boundary and exclude future dates', () => {
    const habit = makeHabit('2025-11-01', ['2025-12-31', '2026-01-02'])
    const stats = getStatistics([habit], '2026-01-01')
    assert.equal(stats.days.length, 28)
    assert.equal(stats.days[0].key, '2025-12-08')
    assert.equal(stats.days.at(-1).key, '2026-01-04')
    assert.equal(stats.period.possible, 25)
    assert.deepEqual(stats.week, {done: 1, possible: 4, percent: 25})
    assert.equal(stats.days.at(-1).habits.length, 0)
    assert.equal(stats.hasNext, false)
})

test('partial weeks count only active habits and use the same marks as the sheet', () => {
    const first = makeHabit('2026-01-05', ['2026-01-05'])
    const second = makeHabit('2026-01-06')
    const stats = () => getStatistics([first, second], '2026-01-06')
    assert.equal(stats().week.percent, 33)
    setCompletion(second, '2026-01-06', true)
    assert.equal(stats().week.percent, 67)
    setCompletion(second, '2026-01-06', false)
    assert.equal(stats().week.done, 1)
})

test('reset preserves habits and prevents editing dates before reset', () => {
    const habits = resetHabitStats(
        [makeHabit('2025-11-01', ['2026-01-05'])],
        '2026-01-06',
    )
    const stats = getStatistics(habits, '2026-01-06')
    assert.deepEqual(stats.period, {done: 0, possible: 1, percent: 0})
    assert.equal(stats.days[21].habits.length, 0)
    assert.equal(stats.hasPrevious, false)
})

test('history stops at the first week, empty periods have no percentage', () => {
    const stats = getStatistics(
        [makeHabit('2025-12-30')],
        '2026-02-15',
        parseDateKeyToDate('2020-01-01'),
    )
    assert.equal(stats.days[0].key, '2025-12-29')
    assert.equal(stats.hasPrevious, false)
    assert.equal(stats.hasNext, true)
    assert.equal(getStatistics([], '2026-02-15').period.percent, null)
})
