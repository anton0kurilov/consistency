<script>
    import {tick} from 'svelte'
    import {
        addDays,
        dateKey,
        formatDayTitle,
        parseDateKeyToDate,
        startOfWeek,
    } from '../scripts/utils.js'
    import cover from '../assets/november-cover.webp'
    import HabitList from './HabitList.svelte'
    import ProgressRing from './ProgressRing.svelte'
    import HabitEditor from './HabitEditor.svelte'

    let {
        habits,
        today,
        desktop,
        selectedDay = $bindable(),
        ontoggle,
        onchange,
    } = $props()
    let calendarOpen = $state(false)
    let rail
    let current = $derived(parseDateKeyToDate(today))
    let selected = $derived(parseDateKeyToDate(selectedDay))
    let monday = $derived(startOfWeek(selected))
    let week = $derived(Array.from({length: 7}, (_, i) => addDays(monday, i)))
    let recent = $derived(selectedDay === dateKey(addDays(current, -1)))
    let available = $derived(
        habits.filter(
            (habit) =>
                !habit.statsStartedAt || selectedDay >= habit.statsStartedAt,
        ),
    )

    const days = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
    const fullDate = new Intl.DateTimeFormat('ru', {
        day: 'numeric',
        month: 'long',
    })
    const shortDate = new Intl.DateTimeFormat('ru', {
        day: 'numeric',
        month: 'short',
    })
    let title = $derived(
        selectedDay === today
            ? 'Сегодня'
            : recent
              ? 'Вчера'
              : fullDate.format(selected),
    )
    let subtitle = $derived.by(() => {
        const name = selected.toLocaleDateString('ru', {weekday: 'long'})
        if (recent || selectedDay === today) {
            return `${fullDate.format(selected)}, ${name}`
        }
        const label = name[0].toUpperCase() + name.slice(1)
        return selected.getFullYear() === current.getFullYear()
            ? label
            : `${label}, ${selected.getFullYear()} г.`
    })

    async function choose(key) {
        const returning = key === today && selectedDay !== today
        selectedDay = key
        calendarOpen = false
        if (returning) {
            await tick()
            rail?.querySelector('[aria-current="date"]')?.focus({
                preventScroll: true,
            })
        }
    }

    async function shift(offset) {
        const next = dateKey(addDays(selected, offset))
        selectedDay = next > today ? today : next
        if (offset > 0 && selectedDay >= dateKey(startOfWeek(current))) {
            await tick()
            rail?.querySelector('[aria-pressed="true"]')?.focus({
                preventScroll: true,
            })
        }
    }
</script>

{#snippet arrow(path)}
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
        <path d={path} />
    </svg>
{/snippet}

<div class="date-panel">
    <div class="week-heading">
        <header class="view-header">
            <h1
                class="view-title"
                class:dated={!recent && selectedDay !== today}
            >
                {#if desktop}
                    {title}
                {:else}
                    <button
                        type="button"
                        class="date-trigger"
                        data-calendar
                        aria-expanded={calendarOpen}
                        aria-controls="week-calendar"
                        aria-label={`${title}, выбрать дату`}
                        onclick={() => (calendarOpen = !calendarOpen)}
                    >
                        {title}{@render arrow('m5 8 5 5 5-5')}
                    </button>
                {/if}
            </h1>
            <p>{subtitle}</p>
        </header>
        {#if available.length}
            <ProgressRing habits={available} day={selectedDay} />
        {/if}
        {#if selectedDay !== today}
            <button
                type="button"
                class="app-today"
                data-today
                aria-label="Сегодня, вернуться к текущему дню"
                onclick={() => choose(today)}
            >
                {@render arrow(
                    'M5 5h10q1 0 1 1v9q0 1-1 1H5q-1 0-1-1V6q0-1 1-1ZM7 3v4m6-4v4M4 9h12',
                )}
                Сегодня
            </button>
        {/if}
        <img class="week-cover" src={cover} width="420" height="420" alt="" />
        <div class="cover-rail" bind:this={rail}>
            <div class="day-rail pane" role="group" aria-label="Выбор дня">
                {#each week as date, i}
                    {@const key = dateKey(date)}
                    <button
                        type="button"
                        class="rail-day"
                        data-day={key}
                        aria-current={key === today ? 'date' : undefined}
                        aria-pressed={key === selectedDay}
                        aria-label={formatDayTitle(date)}
                        disabled={key > today}
                        onclick={() => choose(key)}
                    >
                        <span>{days[i]}</span><strong>{date.getDate()}</strong>
                    </button>
                {/each}
            </div>
        </div>
    </div>

    <div
        id="week-calendar"
        class="week-calendar"
        hidden={!desktop && !calendarOpen}
    >
        <div class="week-calendar-header">
            <p class="week-period" aria-live="polite">
                {shortDate.formatRange(monday, week[6])}
            </p>
            <div
                class="week-arrows"
                role="group"
                aria-label="Переключение недель"
            >
                <button
                    type="button"
                    class="week-arrow"
                    data-shift="-1"
                    aria-label="Предыдущая неделя"
                    onclick={() => shift(-7)}
                >
                    {@render arrow('m8 5 5 5-5 5')}
                </button>
                <button
                    type="button"
                    class="week-arrow"
                    data-shift="1"
                    aria-label="Следующая неделя"
                    onclick={() => shift(7)}
                    disabled={dateKey(week[6]) >= today}
                >
                    {@render arrow('m8 5 5 5-5 5')}
                </button>
            </div>
        </div>
    </div>
</div>

<div class="habit-content">
    {#if available.length}
        <HabitList habits={available} day={selectedDay} {ontoggle} />
    {:else}
        <p class="empty">
            {habits.length ? 'За этот день нет данных' : 'Привычек пока нет'}
        </p>
    {/if}
    <HabitEditor {habits} {onchange} />
</div>

<style>
    .date-panel {
        display: contents;
    }
    :global(.desktop) .date-panel {
        display: block;
        position: sticky;
        top: 0;
        align-self: start;
        min-width: 0;
    }
    :global(.desktop) .habit-content {
        min-width: 0;
    }
    @media (max-height: 580px) {
        :global(.desktop) .date-panel {
            position: static;
        }
    }
    .week-heading .view-title.dated {
        font-size: clamp(29px, 8.6vw, 36px);
    }
    .empty {
        color: var(--muted);
        margin: 24px 0 4px;
    }
    @media (min-width: 568px) and (max-width: 1023px) and (max-height: 510px) {
        .habit-content {
            grid-area: 1 / 2 / 3;
            min-width: 0;
            min-height: 0;
            max-height: 100%;
            overflow: auto;
            padding-inline: 8px;
            margin-inline: -8px;
            align-self: safe center;
        }
        .week-heading .view-title.dated {
            font-size: 29px;
        }
    }
</style>
