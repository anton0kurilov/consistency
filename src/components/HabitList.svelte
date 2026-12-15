<script>
    import {isCompletedOn} from '../scripts/domain.js'
    let {habits, day, ontoggle} = $props()
</script>

<ul class="habit-list">
    {#each habits as habit (habit.id)}
        <li>
            <button
                type="button"
                class="habit"
                aria-pressed={isCompletedOn(habit, day)}
                onclick={() => ontoggle(habit.id, day)}
            >
                <span dir="auto">{habit.name}</span>
                <span class="mark">
                    <svg
                        class="icon"
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.55"
                        stroke-linejoin="round"
                        stroke-linecap="round"
                    >
                        <path d="m5 10 3 3 7-7" />
                    </svg>
                </span>
            </button>
        </li>
    {/each}
</ul>
