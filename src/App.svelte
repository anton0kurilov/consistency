<script>
    import {onMount, tick} from 'svelte'
    import Habits from './components/Habits.svelte'
    import Stats from './components/Stats.svelte'
    import Settings from './components/Settings.svelte'
    import {STORAGE_KEY, TAB_KEY} from './scripts/constants.js'
    import {loadHabits, saveHabits} from './scripts/storage.js'
    import {isCompletedOn, setCompletion} from './scripts/domain.js'
    import {todayKey} from './scripts/utils.js'

    const tabs = {list: 'Привычки', stats: 'Статистика', settings: 'Настройки'}
    function initialTab() {
        try {
            const saved = localStorage.getItem(TAB_KEY)
            if (Object.hasOwn(tabs, saved)) return saved
        } catch {
            // Browsers can disable localStorage.
        }
        return 'list'
    }

    let tab = $state(initialTab())
    let habits = $state.raw(loadHabits())
    let today = $state(todayKey())
    let selectedDay = $state(todayKey())
    let error = $state('')
    let body

    function reload() {
        habits = loadHabits()
    }

    function change(next, options) {
        try {
            saveHabits(next, options)
            habits = next
            error = ''
            return true
        } catch {
            error =
                'Не удалось сохранить изменения. Проверь доступ к хранилищу браузера.'
            return false
        }
    }

    function toggle(id, day) {
        const habit = habits.find((item) => item.id === id)
        if (
            !habit ||
            day > today ||
            (habit.statsStartedAt && day < habit.statsStartedAt)
        )
            return false
        const updated = {...habit}
        setCompletion(updated, day, !isCompletedOn(habit, day))
        return change(habits.map((item) => (item === habit ? updated : item)))
    }

    async function navigate(next) {
        if (tab === 'list' && next === tab) selectedDay = today
        tab = next
        try {
            localStorage.setItem(TAB_KEY, next)
        } catch {
            // Navigation works even if the preference cannot be persisted.
        }
        await tick()
        body.scrollTop = 0
    }

    onMount(() => {
        function updateDate() {
            const now = todayKey()
            if (selectedDay === today || selectedDay > now) selectedDay = now
            today = now
        }
        function onStorage(event) {
            if (event.key === STORAGE_KEY || event.key === null) reload()
        }
        const timer = setInterval(updateDate, 30000)
        window.addEventListener('storage', onStorage)
        document.addEventListener('visibilitychange', updateDate)
        return () => {
            clearInterval(timer)
            window.removeEventListener('storage', onStorage)
            document.removeEventListener('visibilitychange', updateDate)
        }
    })
</script>

<svelte:head><title>{tabs[tab]} — Consistency</title></svelte:head>

<div class="app">
    {#if error}
        <p role="alert">{error}</p>
    {/if}
    <main class="app-body" bind:this={body}>
        {#if tab === 'list'}
            <Habits
                {habits}
                {today}
                bind:selectedDay
                ontoggle={toggle}
                onchange={change}
            />
        {:else if tab === 'stats'}
            <Stats {habits} {today} ontoggle={toggle} />
        {/if}
        <Settings
            {habits}
            {today}
            active={tab === 'settings'}
            onchange={change}
            onreload={reload}
        />
    </main>
    <nav class="app-nav" aria-label="Разделы приложения">
        {#each Object.entries(tabs) as [key, name]}
            <button
                type="button"
                data-view={key}
                aria-current={tab === key ? 'page' : undefined}
                onclick={() => navigate(key)}
            >
                {name}
            </button>
        {/each}
    </nav>
</div>

<style>
    [role='alert'] {
        padding: 12px 20px;
        font-size: 14px;
        background: var(--pane);
    }
</style>
