<script>
    import {onMount, tick} from 'svelte'
    import {SYNC_EVENT, SYNC_SEED_KEY} from '../scripts/constants.js'
    import {resetHabitStats} from '../scripts/domain.js'
    import {
        clearStoredSeed,
        generateSeedPhrase,
        getAccountIdFragment,
        getStoredSeed,
        isSyncConfigured,
        normalizeSeed,
        pushLocalState,
        setStoredSeed,
        syncOnce,
    } from '../scripts/sync.js'

    let {onreload, habits, onchange, today, active} = $props()

    const unavailable = !isSyncConfigured()
        ? 'Сервис синхронизации не настроен.'
        : !globalThis.crypto?.subtle
          ? 'Для шифрования открой приложение по HTTPS в современном браузере.'
          : ''
    const storageError =
        'Нет доступа к хранилищу браузера. Проверь разрешения сайта.'
    const messages = {
        pushed: 'Отметки отправлены',
        pulled: 'Отметки получены',
        'up-to-date': 'Данные актуальны',
    }

    let seed = $state('')
    let draft = $state('')
    let account = $state('')
    let status = $state('Выключена')
    let busy = $state(false)
    let error = $state('')
    let copyState = $state('')
    let resetMessage = $state('')
    let input = $state()
    let summary = $state()
    let copyButton = $state()
    let timer
    let pending = false
    let forcePush = false
    let mounted = false

    $effect(() => {
        if (!active) {
            copyState = ''
            resetMessage = ''
        }
    })

    function loadAccount() {
        clearTimeout(timer)
        pending = false
        forcePush = false
        account = ''
        error = ''
        draft = ''
        copyState = ''
        try {
            seed = normalizeSeed(getStoredSeed())
        } catch {
            error = storageError
            return
        }
        status = seed ? 'Включена' : 'Выключена'
        if (!seed || unavailable) return
        const current = seed
        getAccountIdFragment(current)
            .then((id) => {
                if (seed === current) account = id
            })
            .catch(() => {
                if (seed === current) account = ''
            })
        runSync()
    }

    async function runSync() {
        if (!mounted || !seed || unavailable) return
        clearTimeout(timer)
        if (busy) {
            pending = true
            return
        }
        busy = true
        status = 'Синхронизация…'
        error = ''
        const current = seed
        const push = forcePush
        forcePush = false
        try {
            const result = await (push
                ? pushLocalState(current)
                : syncOnce(current))
            if (!mounted || current !== seed) return
            if (result.appliedRemote) onreload()
            if (result.status === 'local-changed') {
                pending = true
            } else if (result.status === 'seed-mismatch') {
                status = 'Ошибка'
                error =
                    'Не удалось расшифровать данные. Отключи синхронизацию и проверь сид-фразу.'
            } else if (messages[result.status]) {
                status = messages[result.status]
            } else {
                throw new Error('sync_failed')
            }
        } catch {
            if (mounted && seed === current) {
                status = 'Ошибка'
                error =
                    'Не удалось синхронизировать данные. Проверь подключение к интернету и попробуй снова.'
                forcePush ||= push
            }
        } finally {
            busy = false
            if (pending && mounted) {
                pending = false
                runSync()
            }
        }
    }

    function scheduleSync(event) {
        if (!seed || unavailable) return
        forcePush ||= event.detail?.syncMode === 'push'
        clearTimeout(timer)
        timer = setTimeout(runSync, 700)
    }

    function handleStorage(event) {
        if (event.key === SYNC_SEED_KEY || event.key === null) loadAccount()
    }

    onMount(() => {
        mounted = true
        window.addEventListener(SYNC_EVENT, scheduleSync)
        window.addEventListener('online', runSync)
        window.addEventListener('storage', handleStorage)
        loadAccount()
        return () => {
            mounted = false
            clearTimeout(timer)
            window.removeEventListener(SYNC_EVENT, scheduleSync)
            window.removeEventListener('online', runSync)
            window.removeEventListener('storage', handleStorage)
        }
    })

    function generate() {
        if (draft.trim() && !confirm('Заменить введённую сид-фразу новой?'))
            return
        draft = generateSeedPhrase()
        error = ''
        input.focus()
    }

    async function connect(event) {
        event.preventDefault()
        const next = normalizeSeed(draft)
        if (!next) {
            error = 'Введи сид-фразу или создай новую.'
            input.focus()
            return
        }
        if (
            habits.length &&
            !confirm(
                'Если для этой сид-фразы уже есть данные в облаке, они заменят привычки и отметки в этом браузере. Подключить?',
            )
        )
            return
        try {
            setStoredSeed(next)
        } catch {
            error = storageError
            return
        }
        loadAccount()
        await tick()
        copyButton?.focus()
    }

    async function disconnect() {
        if (
            busy ||
            !confirm(
                'Отключить синхронизацию на этом устройстве? Привычки останутся в браузере. Для повторного подключения понадобится сид-фраза.',
            )
        )
            return
        try {
            clearStoredSeed()
        } catch {
            error = storageError
            return
        }
        loadAccount()
        await tick()
        summary?.focus()
    }

    async function copySeed() {
        const current = seed
        try {
            await navigator.clipboard.writeText(current)
            if (current === seed) copyState = 'copied'
        } catch {
            if (current === seed) copyState = 'manual'
        }
    }

    function reset() {
        const impact = seed
            ? ' Сброс затронет и другие подключённые устройства.'
            : ''
        if (
            !confirm(
                'Удалить все отметки за всё время? Привычки останутся.' +
                    impact +
                    ' Отменить сброс нельзя.',
            )
        )
            return
        if (onchange(resetHabitStats(habits, today), {syncMode: 'push'})) {
            resetMessage = 'Статистика сброшена. Привычки сохранены.'
        }
    }
</script>

{#if active}
    <header class="view-header">
        <h1 class="view-title">Настройки</h1>
    </header>
    <section class="sync-card pane" aria-labelledby="sync-title">
        <header class="sync-header">
            <h2 id="sync-title">Синхронизация</h2>
            <span class="sync-status" role="status">
                {unavailable ? 'Недоступна' : status}
            </span>
        </header>
        {#if unavailable}
            <p>{unavailable}</p>
        {:else if seed}
            <p>
                Данные шифруются на устройстве.{account
                    ? ' Аккаунт ' + account
                    : ''}
            </p>
            <p>
                Чтобы подключить другое устройство, вставь на нём эту же
                сид-фразу. Храни её в секрете.
            </p>
            <button
                type="button"
                class="sync-button"
                bind:this={copyButton}
                onclick={copySeed}
            >
                Скопировать сид-фразу
            </button>
            <p role="status">
                {#if copyState === 'copied'}
                    Сид-фраза скопирована.
                {:else if copyState === 'manual'}
                    Скопируй сид-фразу вручную.
                {/if}
            </p>
            {#if copyState === 'manual'}
                <textarea
                    aria-label="Сид-фраза"
                    rows="4"
                    readonly
                    value={seed}
                    onfocus={(e) => e.target.select()}></textarea>
            {/if}
            <div class="actions">
                <button class="secondary" onclick={runSync} disabled={busy}>
                    {error ? 'Повторить' : 'Синхронизировать'}
                </button>
                <button class="secondary" onclick={disconnect} disabled={busy}>
                    Отключить
                </button>
            </div>
        {:else}
            <p>Сейчас отметки хранятся только в этом браузере.</p>
            <details>
                <summary bind:this={summary}>
                    Как подключить устройства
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
                        <path d="m5 8 5 5 5-5" />
                    </svg>
                </summary>
                <dl class="sync-details">
                    <dt>На первом устройстве</dt>
                    <dd>
                        Нажми «Сгенерировать» и сохрани сид-фразу. Это твой
                        секретный ключ. Затем нажми «Подключить».
                    </dd>
                    <dt>На другом устройстве</dt>
                    <dd>Вставь ту же сид-фразу и нажми «Подключить».</dd>
                </dl>
                <form onsubmit={connect}>
                    <label for="sync-seed">Сид-фраза</label>
                    <textarea
                        id="sync-seed"
                        bind:this={input}
                        bind:value={draft}
                        rows="3"
                        spellcheck="false"
                        autocapitalize="none"
                        autocomplete="off"
                        aria-describedby={error ? 'sync-error' : undefined}
                    ></textarea>
                    <div class="actions">
                        <button
                            class="secondary"
                            type="button"
                            onclick={generate}
                        >
                            Сгенерировать
                        </button>
                        <button class="sync-button" type="submit">
                            Подключить
                        </button>
                    </div>
                </form>
            </details>
        {/if}
        {#if error}
            <p role="alert" id="sync-error">{error}</p>
        {/if}
    </section>
    {#if habits.length}
        <section class="sync-card pane" aria-labelledby="reset-title">
            <header class="sync-header">
                <h2 id="reset-title">Статистика</h2>
            </header>
            <p>Сброс удалит все отметки и сохранит список привычек.</p>
            <button class="secondary reset" onclick={reset} disabled={busy}>
                Сбросить статистику
            </button>
            <p role="status">{resetMessage}</p>
        </section>
    {/if}
{/if}

<style>
    form,
    .actions,
    .reset {
        margin-top: 12px;
    }
    form,
    .secondary {
        font-size: 14px;
        font-weight: 600;
    }
    textarea {
        display: block;
        margin-top: 6px;
        padding: 10px;
        width: 100%;
        font-weight: 400;
        line-height: 1.4;
        font-family: inherit;
        font-size: 16px;
        resize: vertical;
        color: var(--text);
        background: var(--bg);
        border: 1px solid var(--rim);
        border-radius: 8px;
    }
    textarea:focus-visible {
        outline: 2px solid var(--text);
    }
    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
    }
    .actions button {
        flex: 1 auto;
        margin: 0;
        width: auto;
    }
    .secondary {
        padding: 8px 12px;
        border: 0;
        border-radius: 8px;
        background: var(--active);
        min-height: 44px;
    }
    .secondary:disabled {
        opacity: 0.6;
    }
    .secondary:enabled:active {
        background: var(--rim);
    }
    @media (hover: hover) {
        .secondary:enabled:hover {
            background: var(--line);
        }
    }
</style>
