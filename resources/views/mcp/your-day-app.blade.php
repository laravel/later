<x-mcp::app :title="$title">
    <x-slot:head>
        <link rel="stylesheet" href="https://fonts.bunny.net/css?family=inter:400,500,600|newsreader:400,400i">
        <style>
            :root {
                color-scheme: dark;
                --background: #15120e;
                --card: #221d17;
                --accent: #2b251e;
                --border: #2b251e;
                --input: #3a3229;
                --foreground: #efe8dc;
                --soft: #cfc6b6;
                --muted: #a89f90;
                --primary: #f5b451;
                --primary-hover: #ffd28a;
                --late: #e9826a;
                --listening: #7fc98a;
                --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
                --serif: 'Newsreader', ui-serif, Georgia, serif;
                --sans: 'Inter', ui-sans-serif, system-ui, sans-serif;
            }

            * { box-sizing: border-box; }

            body {
                margin: 0;
                padding: 20px 16px 16px;
                background: var(--background) radial-gradient(60% 120px at 50% 0, rgb(245 180 81 / 0.08), transparent);
                color: var(--foreground);
                font: 400 14px/1.5 var(--sans);
                -webkit-font-smoothing: antialiased;
            }

            h1 {
                margin: 0;
                font: 400 26px/1.2 var(--serif);
                text-wrap: balance;
            }

            .meta { margin: 4px 0 0; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }

            .label {
                margin: 24px 4px 8px;
                color: var(--muted);
                font-size: 12px;
                font-weight: 600;
                letter-spacing: 0.08em;
                text-transform: uppercase;
            }

            ul {
                margin: 0;
                padding: 0;
                list-style: none;
                border: 1px solid var(--border);
                border-radius: 20px;
                background: rgb(34 29 23 / 0.5);
                overflow: hidden;
            }

            li {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px 14px;
                transition: opacity 150ms var(--ease-out);
            }

            li + li { border-top: 1px solid var(--border); }
            li[aria-busy="true"] { opacity: 0.6; }

            .done {
                position: relative;
                flex: none;
                width: 20px;
                height: 20px;
                padding: 0;
                border: 1.5px solid var(--input);
                border-radius: 9999px;
                background: none;
                cursor: pointer;
                transition: border-color 150ms var(--ease-out), background-color 150ms var(--ease-out);
            }

            .done::before { content: ''; position: absolute; inset: -12px; }
            .done:hover { border-color: var(--listening); background: rgb(127 201 138 / 0.1); }
            li.next .done { border-color: var(--primary); }
            li.late .done { border-color: var(--late); }

            .body { flex: 1; min-width: 0; }
            .title { overflow-wrap: anywhere; }
            .when { color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
            li.next .when { color: var(--primary); }
            li.late .when { color: var(--late); }

            .actions { display: flex; flex: none; gap: 4px; }

            .chip {
                position: relative;
                height: 30px;
                padding: 0 10px;
                border: 1px solid var(--input);
                border-radius: 9999px;
                background: none;
                color: var(--soft);
                font: 500 12px/1 var(--sans);
                white-space: nowrap;
                cursor: pointer;
                transition: background-color 150ms var(--ease-out), color 150ms var(--ease-out);
            }

            .chip::before { content: ''; position: absolute; inset: -7px 0; }
            .chip:hover { background: var(--accent); color: var(--foreground); }

            button:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
            button:disabled { cursor: default; }

            .empty {
                margin: 0;
                padding: 16px 4px;
                color: var(--muted);
                font: italic 400 17px/1.4 var(--serif);
            }

            .error { margin: 16px 4px 0; color: var(--late); font-size: 13px; }

            @media (max-width: 420px) {
                li { flex-wrap: wrap; }
                .actions { width: 100%; padding-left: 32px; }
            }

            @media (prefers-reduced-motion: reduce) {
                * { transition-duration: 1ms !important; }
            }
        </style>
    </x-slot:head>

    <main id="day" data-snoozes='@json($snoozes)'>
        <h1 id="greeting">Your day</h1>
        <p class="meta" id="now"></p>

        <p class="label">Today</p>
        <div id="today"><p class="empty">Loading your day…</p></div>

        <p class="label">Someday</p>
        <div id="someday"></div>

        <p class="error" id="error" role="alert" hidden></p>
    </main>

    <script type="module">
    createMcpApp(async (app) => {
        const snoozes = JSON.parse(document.getElementById('day').dataset.snoozes);
        const tomorrow = snoozes.find((snooze) => snooze.value === 'tomorrow');

        // "Ask" puts a message in the chat, so it shows only in hosts that accept messages from apps.
        const canAsk = Boolean(app.getHostCapabilities()?.message);
        let busy = false;

        // A day comes back as structured content from show_your_day and snooze_todo, or as JSON text from older hosts.
        function dayFrom(result) {
            if (result?.structuredContent?.today) {
                return result.structuredContent;
            }

            try {
                const day = JSON.parse(result?.content?.[0]?.text ?? '');

                return Array.isArray(day?.today) ? day : null;
            } catch {
                return null;
            }
        }

        function showError(message) {
            const error = document.getElementById('error');
            error.textContent = message;
            error.hidden = false;
        }

        function when(todo, isNext) {
            if (todo.late) {
                return `Late · ${todo.due_at.slice(11)}`;
            }

            if (todo.due_at === null) {
                return 'No time yet';
            }

            return isNext ? `Next · ${todo.due_in}` : todo.due_at.slice(todo.column === 'today' ? 11 : 0);
        }

        function row(todo, isNext) {
            const item = document.createElement('li');
            item.className = todo.late ? 'late' : isNext ? 'next' : '';

            const done = document.createElement('button');
            done.className = 'done';
            done.setAttribute('aria-label', `Mark "${todo.title}" done`);
            done.addEventListener('click', () => finish(todo, item));

            const body = document.createElement('div');
            body.className = 'body';
            body.innerHTML = '<div class="title"></div><div class="when"></div>';
            body.querySelector('.title').textContent = todo.title;
            body.querySelector('.when').textContent = when(todo, isNext);

            const actions = document.createElement('div');
            actions.className = 'actions';

            const snooze = document.createElement('button');
            snooze.className = 'chip';
            snooze.textContent = tomorrow.label;
            snooze.addEventListener('click', () => snoozeUntilTomorrow(todo, item));

            const ask = document.createElement('button');
            ask.className = 'chip';
            ask.textContent = 'Ask';
            ask.setAttribute('aria-label', `Ask about "${todo.title}"`);
            ask.addEventListener('click', () => app.sendMessage(`Help me with my Later to-do #${todo.id}: "${todo.title}".`));

            actions.append(...[todo.column === 'today' && snooze, canAsk && ask].filter(Boolean));
            item.append(done, body, actions);

            return item;
        }

        function list(todos, empty, nextId) {
            if (todos.length === 0) {
                const line = document.createElement('p');
                line.className = 'empty';
                line.textContent = empty;

                return line;
            }

            const items = document.createElement('ul');
            items.append(...todos.map((todo) => row(todo, todo.id === nextId)));

            return items;
        }

        function render(day) {
            const next = day.today.find((todo) => ! todo.late);

            document.getElementById('greeting').textContent = day.name ? `${day.name.split(' ')[0]}'s day` : 'Your day';
            document.getElementById('now').textContent = `${day.now.slice(11)} in ${day.timezone}`;
            document.getElementById('today').replaceChildren(list(day.today, 'Nothing due today. Enjoy the quiet.', next?.id));
            document.getElementById('someday').replaceChildren(list(day.someday, 'Nothing for someday yet.'));
            document.getElementById('error').hidden = true;
        }

        async function change(item, call) {
            if (busy) {
                return;
            }

            busy = true;
            item.setAttribute('aria-busy', 'true');
            item.querySelectorAll('button').forEach((button) => button.disabled = true);

            try {
                const result = await call();

                if (result.isError) {
                    showError(result.content?.[0]?.text ?? 'Later could not change this to-do.');
                    item.removeAttribute('aria-busy');
                    item.querySelectorAll('button').forEach((button) => button.disabled = false);

                    return;
                }

                const day = dayFrom(result) ?? dayFrom(await app.callServerTool('show_your_day', {}));

                if (day) {
                    render(day);
                }
            } catch (error) {
                showError(error?.message ?? 'Later could not be reached.');
            } finally {
                busy = false;
            }
        }

        // Finishing uses update_todo, the same tool the model calls. Snoozing uses snooze_todo, which only this app sees.
        function finish(todo, item) {
            return change(item, () => app.callServerTool('update_todo', { todo_id: todo.id, action: 'complete' }));
        }

        function snoozeUntilTomorrow(todo, item) {
            return change(item, () => app.callServerTool('snooze_todo', { todo_id: todo.id, snooze: tomorrow.value }));
        }

        app.onToolResult((params) => {
            const result = params.result ?? params;

            if (result.isError) {
                showError(result.content?.[0]?.text ?? 'Later could not show your day.');

                return;
            }

            const day = dayFrom(result);

            if (day) {
                render(day);
            }
        });

        app.autoResize();
    });
    </script>
</x-mcp::app>
