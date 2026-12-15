<script>
    import {tick} from 'svelte'
    import HabitList from './HabitList.svelte'
    import ProgressRing from './ProgressRing.svelte'
    import {getStatistics} from '../scripts/statistics.js'
    import {calcCompletionStats, calcStreak} from '../scripts/domain.js'
    import {addDays, pluralize} from '../scripts/utils.js'

    let {habits, today, desktop, ontoggle} = $props()
    const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
    const dateFormat = new Intl.DateTimeFormat('ru', {
        day: 'numeric',
        month: 'long',
    })
    const periodFormat = new Intl.DateTimeFormat('ru', {
        day: 'numeric',
        month: 'short',
    })
    const moves = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}

    let requestedStart = $state(null)
    let focused = $state(null)
    let opened = $state(null)
    let expanded = $derived(desktop)
    let sheet
    let grid = $state()
    let arrows = $state()
    let stats = $derived(getStatistics(habits, today, requestedStart))
    let days = $derived(stats.days)
    let end = $derived(days.findLast((day) => day.key <= today).date)
    let dateRange = $derived.by(() => {
        if (days[0].key.slice(0, 4) === today.slice(0, 4)) {
            return periodFormat.formatRange(stats.start, days[27].date)
        }
        const short = new Intl.DateTimeFormat('ru', {dateStyle: 'short'})
        return short.format(stats.start) + ' – ' + short.format(days[27].date)
    })
    let selected = $derived(days.find((day) => day.key === opened))
    let active = $derived(
        days.find((day) => day.key === focused && day.habits.length) ??
            days.findLast((day) => day.habits.length),
    )

    function describe(day) {
        const label = day.date.toLocaleDateString('ru', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        })
        if (day.key > today) return label + ', будущий день'
        if (!day.habits.length) return label + ', нет привычек'
        return label + ', ' + day.done + ' из ' + day.habits.length
    }

    async function shift(direction, button) {
        requestedStart = addDays(stats.start, direction * 7)
        focused = null
        await tick()
        if (button.disabled) arrows?.querySelector('button:enabled')?.focus()
    }

    function moveFocus(event, index) {
        if (event.altKey || event.ctrlKey || event.metaKey) return
        const delta = moves[event.key]
        if (!delta) return
        event.preventDefault()
        const next = days[index + delta]
        if (!next?.habits.length) return
        focused = next.key
        grid.querySelector(`[data-stats-day="${next.key}"]`).focus()
    }

    async function openDay(key) {
        focused = key
        opened = key
        await tick()
        if (selected) sheet.showModal()
    }

    function closeDay() {
        opened = null
        grid?.querySelector('[tabindex="0"]')?.focus({preventScroll: true})
    }

    function checkBackdrop(event) {
        if (event.target !== sheet) return
        const {left, top, right, bottom} = sheet.getBoundingClientRect()
        const {clientX: x, clientY: y} = event
        if (x < left || x > right || y < top || y > bottom) sheet.close()
    }

    // A sync or reset can make the displayed date unavailable.
    $effect(() => {
        if (opened && !selected?.habits.length) sheet?.close()
    })
</script>

{#snippet card(label, result)}
    <article>
        {label}
        <strong>{result.percent === null ? '—' : result.percent + '%'}</strong>
        <small>{result.done} из {result.possible}</small>
    </article>
{/snippet}

{#snippet arrow()}
    <svg
        class="icon"
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.55"
        stroke-linecap="round"
        stroke-linejoin="round"
    >
        <path d="m8 5 5 5-5 5" />
    </svg>
{/snippet}

<header class="view-header">
    <h1 class="view-title">Статистика</h1>
    {#if !habits.length}
        <p>Добавь первую привычку во вкладке «Привычки».</p>
    {/if}
</header>

{#if habits.length}
    <div class="totals" aria-live="polite">
        {@render card(dateFormat.formatRange(days[21].date, end), stats.week)}
        {@render card('За 4 недели', stats.period)}
    </div>

    <div class="period">
        {dateRange}
        <div class="week-arrows" bind:this={arrows}>
            <button
                type="button"
                class="week-arrow"
                data-stats-shift="-7"
                aria-label="Предыдущая неделя"
                disabled={!stats.hasPrevious}
                onclick={(event) => shift(-1, event.currentTarget)}
            >
                {@render arrow()}
            </button>
            <button
                type="button"
                class="week-arrow"
                data-stats-shift="7"
                aria-label="Следующая неделя"
                disabled={!stats.hasNext}
                onclick={(event) => shift(1, event.currentTarget)}
            >
                {@render arrow()}
            </button>
        </div>
    </div>

    <div
        class="heatmap"
        bind:this={grid}
        role="group"
        aria-label="Выполнение по датам. Используйте стрелки для выбора даты"
    >
        {#each weekdays as name}
            <span aria-hidden="true">{name}</span>
        {/each}
        {#each days as day, index (day.key)}
            <button
                type="button"
                data-stats-day={day.key}
                data-level={day.level}
                disabled={!day.habits.length}
                tabindex={active?.key === day.key ? 0 : -1}
                aria-haspopup="dialog"
                aria-current={day.key === today ? 'date' : undefined}
                aria-label={describe(day)}
                onkeydown={(event) => moveFocus(event, index)}
                onclick={() => openDay(day.key)}
            >
                {day.date.getDate()}
            </button>
        {/each}
    </div>
    <div class="heat-key">
        <span>0%</span>
        {#each [0, 1, 2, 3, 4, 5] as level}
            <i data-level={level}></i>
        {/each}
        <span>100%</span>
    </div>

    <details class="breakdown" bind:open={expanded}>
        <summary>По привычкам за всё время</summary>
        {#if expanded}
            {#each habits as habit (habit.id)}
                {@const streak = calcStreak(habit)}
                {@const totals = calcCompletionStats(habit)}
                <div class="breakdown__row">
                    <div>
                        <bdi>{habit.name}</bdi>
                        <small>
                            Текущая серия — {streak}
                            {pluralize(streak, ['день', 'дня', 'дней'])}
                        </small>
                    </div>
                    <div>
                        {totals.completionPercent}%
                        <small>
                            {totals.totalCompletions} из {totals.totalDays}
                        </small>
                    </div>
                </div>
            {/each}
        {/if}
    </details>
{/if}

<dialog
    class="day-sheet"
    bind:this={sheet}
    aria-labelledby="stats-day"
    onclose={closeDay}
    onpointerup={checkBackdrop}
>
    {#if selected}
        <header>
            <h2 id="stats-day">
                {dateFormat.format(selected.date)}
                <span>
                    {selected.date.toLocaleDateString('ru', {weekday: 'long'})}
                </span>
            </h2>
            <ProgressRing habits={selected.habits} day={selected.key} />
            <button
                type="button"
                class="sheet-close"
                aria-label="Закрыть"
                onclick={() => sheet.close()}
            >
                <svg
                    class="icon"
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    stroke="currentColor"
                    stroke-width="1.55"
                    stroke-linecap="round"
                >
                    <path d="m5 5 10 10M15 5 5 15" />
                </svg>
            </button>
        </header>
        <div class="sheet-list">
            <HabitList habits={selected.habits} day={selected.key} {ontoggle} />
        </div>
    {/if}
</dialog>

<style>
    .period {
        overflow-wrap: anywhere;
    }
    .day-sheet h2 span::first-letter {
        text-transform: uppercase;
    }
    .breakdown {
        grid-column: 1 / -1;
        margin-top: 16px;
        font-size: 15px;
        font-weight: 550;
    }
    summary {
        cursor: pointer;
        padding-block: 12px;
        min-height: 44px;
    }
    summary:focus-visible {
        outline-offset: -2px;
    }
    .breakdown__row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding-block: 12px;
        border-top: 1px solid var(--line);
        overflow-wrap: anywhere;
    }
    .breakdown__row div:last-child {
        flex: none;
        text-align: right;
        font-variant-numeric: tabular-nums;
    }
    small {
        display: block;
        font-size: 13px;
        font-weight: 400;
        color: var(--muted);
    }
</style>
