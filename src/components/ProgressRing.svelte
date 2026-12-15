<script>
    import {isCompletedOn} from '../scripts/domain.js'
    import {formatDayTitleByKey} from '../scripts/utils.js'
    let {habits, day} = $props()
    const done = $derived(
        habits.filter((habit) => isCompletedOn(habit, day)).length,
    )
</script>

{#if habits.length}
    <div
        class="week-progress"
        role="progressbar"
        aria-label={`Выполнено за день, ${formatDayTitleByKey(day)}`}
        aria-valuemin="0"
        aria-valuemax={habits.length}
        aria-valuenow={done}
        aria-valuetext={`${done} из ${habits.length}`}
    >
        <svg
            width="56"
            height="56"
            viewBox="0 0 56 56"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            stroke-width="4"
        >
            <circle cx="28" cy="28" r="25" opacity=".32" />
            <circle
                class="week-progress__value"
                cx="28"
                cy="28"
                r="25"
                pathLength="100"
                stroke-dasharray="100"
                stroke-linecap="round"
                stroke-dashoffset={100 - (done / habits.length) * 100}
            />
        </svg>
        <span>{done}/{habits.length}</span>
    </div>
{/if}
