<x-mcp::app :title="$title" class="px-4 pt-5 pb-4 text-sm antialiased">
    <x-slot:head>
        <link rel="stylesheet" href="https://fonts.bunny.net/css?family=inter:400,500,600|newsreader:400,400i">
        @vite('resources/css/app.css')
        <style>[x-cloak] { display: none !important; }</style>

        <script>
        document.addEventListener('alpine:init', () => {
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

            /**
             * Format a "Y-m-d H:i" time relative to "now", the same way as the web: "09:00" today, "Tomorrow 09:00", "Tue 09:00" within a week, or "10 Nov 09:00". A late day reads the same way: "Fri 09:00" within the last week, "23 Oct 09:00" before that.
             */
            function formatTime(value, now) {
                const [day, time] = value.split(' ');
                const date = new Date(`${day}T00:00:00Z`);
                const days = Math.round((date - Date.parse(`${now.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
                const format = (options) => date.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });

                if (days === 0) {
                    return time;
                }

                if (days === 1) {
                    return `Tomorrow ${time}`;
                }

                if (Math.abs(days) < 7) {
                    return `${format({ weekday: 'short' })} ${time}`;
                }

                return `${format({ day: 'numeric', month: 'short' })} ${time}`;
            }

            Alpine.data('day', () => {
                let app = null;

                return {
                    day: null,
                    error: null,
                    busyId: null,
                    canAsk: false,
                    tomorrow: null,

                    init() {
                        this.tomorrow = JSON.parse(this.$el.dataset.snoozes).find((snooze) => snooze.value === 'tomorrow') ?? null;

                        createMcpApp(async (connected) => {
                            app = connected;

                            this.canAsk = Boolean(app.getHostCapabilities()?.message);

                            app.onToolResult((params) => this.show(params.result ?? params, 'Later could not show your day.'));
                            app.autoResize();
                        });
                    },

                    get greeting() {
                        return this.day?.name ? `${this.day.name.split(' ')[0]}'s day` : 'Your day';
                    },

                    get now() {
                        return this.day ? `${this.day.now.slice(11)} in ${this.day.timezone}` : '';
                    },

                    get sections() {
                        if (! this.day) {
                            return [{ label: 'Today', todos: [], empty: 'Loading your day…' }];
                        }

                        return [
                            { label: 'Today', todos: this.day.today, empty: 'Nothing due today. Enjoy the quiet.' },
                            { label: 'Someday', todos: this.day.someday, empty: 'Nothing for someday yet.' },
                        ];
                    },

                    tone(todo) {
                        if (todo.late) {
                            return 'late';
                        }

                        return todo.id === this.day?.today.find((today) => ! today.late)?.id ? 'next' : null;
                    },

                    isBusy(todo) {
                        return this.busyId === todo.id;
                    },

                    rowClass(todo) {
                        return this.isBusy(todo) ? 'opacity-60' : '';
                    },

                    ringClass(todo) {
                        return { next: 'border-primary', late: 'border-late' }[this.tone(todo)] ?? 'border-input';
                    },

                    whenClass(todo) {
                        return { next: 'text-primary', late: 'text-late' }[this.tone(todo)] ?? 'text-muted-foreground';
                    },

                    doneLabel(todo) {
                        return `Mark "${todo.title}" done`;
                    },

                    askLabel(todo) {
                        return `Ask about "${todo.title}"`;
                    },

                    when(todo) {
                        if (todo.due_at === null) {
                            return 'No time yet';
                        }

                        if (todo.late) {
                            return `Late · ${formatTime(todo.due_at, this.day.now)}`;
                        }

                        if (this.tone(todo) === 'next') {
                            return `Next · ${todo.due_in}`;
                        }

                        return todo.column === 'today' ? todo.due_at.slice(11) : formatTime(todo.due_at, this.day.now);
                    },

                    show(result, fallback) {
                        if (result.isError) {
                            this.error = result.content?.[0]?.text ?? fallback;

                            return false;
                        }

                        const day = dayFrom(result);

                        if (day) {
                            this.day = day;
                            this.error = null;
                        }

                        return true;
                    },

                    async change(todo, tool, args) {
                        if (this.busyId !== null) {
                            return;
                        }

                        this.busyId = todo.id;

                        try {
                            const result = await app.callServerTool(tool, args);

                            if (this.show(result, 'Later could not change this to-do.') && ! dayFrom(result)) {
                                this.show(await app.callServerTool('show_your_day', {}), 'Later could not show your day.');
                            }
                        } catch (error) {
                            this.error = error?.message ?? 'Later could not be reached.';
                        } finally {
                            this.busyId = null;
                        }
                    },

                    finish(todo) {
                        return this.change(todo, 'update_todo', { todo_id: todo.id, action: 'complete' });
                    },

                    snooze(todo) {
                        return this.change(todo, 'snooze_todo', { todo_id: todo.id, snooze: this.tomorrow.value });
                    },

                    ask(todo) {
                        app.sendMessage(`Help me with my Later to-do #${todo.id}: "${todo.title}".`);
                    },
                };
            });
        });
        </script>
        <script defer src="https://cdn.jsdelivr.net/npm/@alpinejs/csp@3.17.5/dist/cdn.min.js"></script>
    </x-slot:head>

    @php($chip = "relative h-7.5 cursor-pointer rounded-full border border-input px-2.5 text-xs/none font-medium whitespace-nowrap text-soft transition-colors duration-150 ease-out before:absolute before:inset-x-0 before:-inset-y-[7px] before:content-[''] hover:bg-accent hover:text-foreground disabled:cursor-default")

    <main x-data="day" data-snoozes='@json($snoozes)'>
        <h1 class="font-serif text-[26px]/[1.2] text-balance" x-text="greeting">Your day</h1>
        <p class="mt-1 text-xs text-muted-foreground tabular-nums" x-text="now"></p>

        <template x-for="section in sections" :key="section.label">
            <section>
                <p class="mx-1 mt-6 mb-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase" x-text="section.label"></p>

                <p
                    x-show="section.todos.length === 0"
                    class="px-1 py-4 font-serif text-[17px]/[1.4] text-muted-foreground italic"
                    x-text="section.empty"
                ></p>

                <ul x-show="section.todos.length > 0" class="divide-y divide-border overflow-hidden rounded-card border border-border bg-card/50">
                    <template x-for="todo in section.todos" :key="todo.id">
                        <li
                            class="flex items-center gap-3 px-3.5 py-3 transition-opacity duration-150 ease-out max-[420px]:flex-wrap"
                            :class="rowClass(todo)"
                            :aria-busy="isBusy(todo)"
                        >
                            <button
                                type="button"
                                class="relative size-5 shrink-0 cursor-pointer rounded-full border-[1.5px] transition-colors duration-150 ease-out before:absolute before:-inset-3 before:content-[''] hover:border-listening hover:bg-listening/10 disabled:cursor-default"
                                :class="ringClass(todo)"
                                :aria-label="doneLabel(todo)"
                                :disabled="isBusy(todo)"
                                @click="finish(todo)"
                            ></button>

                            <div class="min-w-0 flex-1">
                                <div class="wrap-anywhere" x-text="todo.title"></div>
                                <div
                                    class="text-xs tabular-nums"
                                    :class="whenClass(todo)"
                                    x-text="when(todo)"
                                ></div>
                            </div>

                            <div class="flex shrink-0 gap-1 max-[420px]:w-full max-[420px]:pl-8">
                                <template x-if="todo.column === 'today' && tomorrow !== null">
                                    <button
                                        type="button"
                                        class="{{ $chip }}"
                                        :disabled="isBusy(todo)"
                                        x-text="tomorrow.label"
                                        @click="snooze(todo)"
                                    ></button>
                                </template>

                                <template x-if="canAsk">
                                    <button
                                        type="button"
                                        class="{{ $chip }}"
                                        :disabled="isBusy(todo)"
                                        :aria-label="askLabel(todo)"
                                        @click="ask(todo)"
                                    >Ask</button>
                                </template>
                            </div>
                        </li>
                    </template>
                </ul>
            </section>
        </template>

        <p x-cloak x-show="error" class="mx-1 mt-4 text-[13px] text-late" role="alert" x-text="error"></p>
    </main>
</x-mcp::app>
