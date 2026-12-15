import {getHabitStartDate, getCompletionsSet} from './domain.js'
import {addDays, dateKey, parseDateKeyToDate, startOfWeek} from './utils.js'

function summarize(days) {
    let done = 0
    let possible = 0
    for (const day of days) {
        done += day.done
        possible += day.habits.length
    }
    const percent = possible ? Math.round((100 * done) / possible) : null
    return {done, possible, percent}
}

export function getStatistics(habits, today, requestedStart) {
    const records = habits.map((habit) => {
        const start = getHabitStartDate(habit)
        return {
            habit,
            start: start ? dateKey(start) : today,
            completions: getCompletionsSet(habit),
        }
    })
    const earliest = records.reduce(
        (key, row) => (row.start < key ? row.start : key),
        today,
    )
    const latest = addDays(startOfWeek(parseDateKeyToDate(today)), -21)
    const oldest = startOfWeek(parseDateKeyToDate(earliest))
    const start = requestedStart
        ? new Date(Math.min(latest, Math.max(oldest, requestedStart)))
        : latest

    const days = Array.from({length: 28}, (_, index) => {
        const date = addDays(start, index)
        const key = dateKey(date)
        const active = []
        let done = 0
        if (key <= today) {
            for (const row of records) {
                if (row.start > key) continue
                active.push(row.habit)
                if (row.completions.has(key)) done++
            }
        }
        // Keep 0 and 100% distinct, even with more than five habits.
        const level =
            done === 0
                ? 0
                : done === active.length
                  ? 5
                  : Math.min(
                        4,
                        Math.max(1, Math.round((5 * done) / active.length)),
                    )
        return {key, date, habits: active, done, level}
    })

    return {
        days,
        start,
        hasPrevious: start > oldest,
        hasNext: start < latest,
        week: summarize(days.slice(-7)),
        period: summarize(days),
    }
}
