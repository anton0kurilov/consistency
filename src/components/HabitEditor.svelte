<script>
    import {tick} from 'svelte'
    import {calcStreak} from '../scripts/domain.js'
    import {pluralize, uid} from '../scripts/utils.js'

    let {habits, onchange} = $props()
    let dialog
    let field = $state()
    let cancel
    let mode = $state('add')
    let id = $state(null)
    let name = $state('')
    let error = $state('')
    let habit = $derived(habits.find((item) => item.id === id))
    const titles = {
        add: 'Новая привычка',
        list: 'Изменить привычку',
        edit: 'Изменить привычку',
        remove: 'Удалить привычку?',
    }

    async function show(next, item) {
        mode = next
        id = item?.id ?? null
        name = item?.name ?? ''
        error = ''
        await tick()
        if (!dialog.open) dialog.showModal()
        if (next === 'add' || next === 'edit') field?.focus()
        if (next === 'remove') cancel.focus()
    }

    function submit(event) {
        event.preventDefault()
        if (mode === 'list') return
        const title = name.trim()
        if (mode !== 'remove' && !title) {
            error = 'Введите название привычки'
            field.focus()
            return
        }
        let next
        if (mode === 'add') {
            const order =
                habits.reduce((max, h) => Math.max(max, h.order), -1) + 1
            next = [
                ...habits,
                {
                    id: uid(),
                    name: title,
                    completions: [],
                    createdAt: new Date().toISOString(),
                    order,
                },
            ]
        } else if (!habit) {
            return
        } else if (mode === 'remove') {
            next = habits
                .filter((h) => h.id !== id)
                .map((h, order) => ({...h, order}))
        } else {
            next = habits.map((h) => (h.id === id ? {...h, name: title} : h))
        }
        if (onchange(next)) dialog.close()
        else error = 'Не удалось сохранить изменения. Попробуйте ещё раз.'
    }
</script>

<div class="actions">
    <button type="button" onclick={() => show('add')}>
        <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            aria-hidden="true"
        >
            <path d="M4 10h12M10 4v12" />
        </svg>
        Добавить привычку
    </button>
    {#if habits.length}
        <button type="button" onclick={() => show('list')}>Изменить</button>
    {/if}
</div>

<dialog bind:this={dialog} aria-labelledby="edit-habit-title">
    <form onsubmit={submit}>
        <header>
            <h2 id="edit-habit-title">{titles[mode]}</h2>
            <button
                type="button"
                bind:this={cancel}
                onclick={() => dialog.close()}
            >
                Отмена
            </button>
        </header>
        {#if mode === 'list'}
            {#each habits as item (item.id)}
                {@const streak = calcStreak(item)}
                <button
                    type="button"
                    class="row"
                    onclick={() => show('edit', item)}
                >
                    <span dir="auto">{item.name}</span>
                    {#if streak}
                        <small>
                            {streak}
                            {pluralize(streak, ['день', 'дня', 'дней'])} подряд
                        </small>
                    {/if}
                </button>
            {:else}
                <p>Привычек пока нет</p>
            {/each}
        {:else if mode !== 'add' && !habit}
            <p role="status">Эта привычка уже удалена.</p>
        {:else if mode === 'remove'}
            <p>«{habit.name}» и все её отметки будут удалены.</p>
            <button class="primary" type="submit">Удалить привычку</button>
        {:else}
            <label>
                Название
                <input
                    bind:this={field}
                    bind:value={name}
                    maxlength="100"
                    name="task-name"
                    placeholder="Например, читать 10 минут"
                    oninput={() => (error = '')}
                />
            </label>
            <button type="submit" class="primary" disabled={!name.trim()}>
                {mode === 'add' ? 'Добавить' : 'Сохранить'}
            </button>
            {#if mode === 'edit'}
                <button
                    type="button"
                    class="remove"
                    onclick={() => show('remove', habit)}
                >
                    Удалить привычку
                </button>
            {/if}
        {/if}
        {#if error}<p role="alert">{error}</p>{/if}
    </form>
</dialog>

<style>
    button {
        min-height: 44px;
        border: 0;
        border-radius: 8px;
        padding: 0 6px;
        color: var(--muted);
        background: transparent;
        font-size: 14px;
        font-weight: 520;
    }
    .actions,
    header,
    .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
    }
    .actions {
        margin: 4px -6px 0;
        flex-wrap: wrap;
    }
    .actions button:first-child {
        display: flex;
        align-items: center;
        gap: 12px;
    }
    dialog {
        color: var(--text);
        background: var(--bg);
        width: min(420px, 100% - 24px);
        border-radius: 20px;
        border: 0;
        padding: 12px 20px 20px;
        max-height: 90dvh;
        overflow-wrap: anywhere;
        overscroll-behavior: contain;
    }
    dialog::backdrop {
        background: rgb(0 0 0 / 32%);
    }
    h2 {
        font-size: 20px;
        letter-spacing: -0.025em;
        margin: 0;
    }
    header {
        margin: 0 -6px 12px 0;
    }
    .row {
        width: 100%;
        text-align: left;
        color: var(--text);
        font-size: 16px;
        padding-block: 8px;
    }
    small,
    label {
        color: var(--muted);
        font-size: 14px;
    }
    small {
        flex: none;
        font-weight: 400;
    }
    input {
        width: 100%;
        margin-top: 6px;
        padding: 10px;
        border-radius: 8px;
        border: 1px solid var(--rim);
        background: var(--bg);
        color: var(--text);
        font: inherit;
        font-size: 16px;
    }
    .primary,
    .remove {
        margin-top: 14px;
        width: 100%;
    }
    .primary {
        background: var(--accent);
        color: var(--accent-ink);
    }
    .primary:disabled {
        opacity: 0.5;
    }
    .remove {
        margin-top: 6px;
    }
    @media (hover: hover) {
        button:hover:not(.primary) {
            background: var(--active);
            color: var(--text);
        }
        .primary:enabled:hover {
            background: #383838;
        }
    }
    button:enabled:active {
        opacity: 0.7;
    }
    button:focus-visible,
    input:focus-visible {
        outline: 2px solid var(--text);
        outline-offset: 2px;
    }
</style>
