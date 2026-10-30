<?php

namespace App\Http\Controllers;

use App\Enums\Column;
use App\Enums\Snooze;
use App\Jobs\DeliverTodo;
use App\Models\Todo;
use App\Models\TodoEvent;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\File;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Converse\Facades\Converse;

class DayController extends Controller
{
    /**
     * Show the conversation with Later and the user's to-dos.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('day', [
            'today' => fn () => $user->localNow()->toDateString(),
            'snoozes' => fn () => collect(Snooze::cases())->map(fn (Snooze $snooze) => [
                'value' => $snooze->value,
                'label' => $snooze->label(),
            ]),
            'todos' => fn () => $user->todos()
                ->chaperone()
                ->with(['history' => fn ($query) => $query->latest('id')->limit(Todo::MAX_HISTORY)])
                ->where(fn ($query) => $query->whereNull('completed_at')->orWhere('completed_at', '>=', now()->subDays(7)))
                ->orderByRaw('due_at is null')
                ->orderBy('due_at')
                ->latest('completed_at')
                ->get()
                ->map(fn (Todo $todo) => [
                    ...$todo->toSummary(),
                    'attachment_url' => $todo->attachment_path === null ? null : route('todos.attachment', $todo),
                    'attachment_is_image' => in_array($todo->attachment_mime_type, TodoAttachmentController::INLINE_MIME_TYPES, true),
                    'history' => $todo->history->map(fn (TodoEvent $event) => $event->toSummary($user->timezone)),
                ]),
            'chat' => fn () => Converse::chat('later', new: $request->session()->has('new_conversation')),
            'welcome' => fn () => $user->welcomed_at === null,
            'introduceChannels' => fn () => $user->welcomed_at !== null && $user->channels_introduced_at === null,
        ]);
    }

    /**
     * Save a to-do typed straight into a column or onto a day, with the file that was dropped on it.
     */
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'column' => ['required', Rule::enum(Column::class)->only([Column::Today, Column::Someday])],
            'due_at' => ['nullable', 'date_format:Y-m-d\TH:i', $this->notTooFarAhead($user)],
            'attachment' => ['nullable', File::types(['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'heif', 'pdf'])->max(10 * 1024)],
        ], $this->tooFarAheadMessages($user));

        if (! $user->canSaveMoreTodos()) {
            throw ValidationException::withMessages([
                'title' => __('You already have :count open to-dos. Finish or delete some first.', ['count' => User::MAX_OPEN_TODOS]),
            ]);
        }

        $attachment = $request->file('attachment');

        $todo = $user->todos()->make([
            'title' => $validated['title'],
        ]);

        if ($attachment !== null) {
            $path = "todos/{$user->id}/".Str::uuid().'-'.Str::slug(pathinfo($attachment->getClientOriginalName(), PATHINFO_FILENAME)).'.'.$attachment->extension();

            $attachment->storeAs($path, ['disk' => Todo::attachmentDisk()]);

            $todo->fill([
                'attachment_path' => $path,
                'attachment_name' => $attachment->getClientOriginalName(),
                'attachment_mime_type' => $attachment->getMimeType(),
            ]);
        }

        if (isset($validated['due_at'])) {
            $todo->fill([
                'due_at' => CarbonImmutable::createFromFormat('Y-m-d\TH:i', $validated['due_at'], $user->timezone)->utc(),
            ]);
        }

        $todo->setRelation('user', $user)->moveTo(Column::from($validated['column']));

        return to_route('day');
    }

    /**
     * Move the to-do to another column, which changes its time.
     */
    public function move(Request $request, Todo $todo): RedirectResponse
    {
        $validated = $request->validate([
            'column' => ['required', Rule::enum(Column::class)],
        ]);

        $todo->moveTo(Column::from($validated['column']));

        return to_route('day');
    }

    /**
     * Snooze the to-do, pick its time, or choose whether it waits for replies.
     */
    public function update(Request $request, Todo $todo): RedirectResponse
    {
        $validated = $request->validate([
            'snooze' => ['required_without_all:due_at,unless_replied', 'nullable', Rule::enum(Snooze::class)],
            'due_at' => ['required_without_all:snooze,unless_replied', 'nullable', 'date_format:Y-m-d\TH:i', $this->notTooFarAhead($todo->user)],
            'unless_replied' => ['required_without_all:snooze,due_at', 'nullable', 'boolean'],
        ], $this->tooFarAheadMessages($todo->user));

        if (isset($validated['snooze'])) {
            $todo->snooze(Snooze::from($validated['snooze']));
        } elseif (isset($validated['due_at'])) {
            $todo->dueAt(CarbonImmutable::createFromFormat('Y-m-d\TH:i', $validated['due_at'], $todo->user->timezone));
        } else {
            $todo->waitForReplies($validated['unless_replied']);
        }

        return to_route('day');
    }

    /**
     * Deliver the to-do now instead of at its time, to the user's Telegram, Slack, or both.
     */
    public function deliver(Todo $todo): RedirectResponse
    {
        $accounts = $todo->user->deliveryAccounts();

        if ($accounts->isEmpty()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Pick where Later delivers in Settings first.')]);

            return to_route('day');
        }

        $todo->update(['due_at' => now()]);

        DeliverTodo::dispatch($todo);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('On its way to your :platform.', ['platform' => User::platformNames($accounts)])]);

        return to_route('day');
    }

    /**
     * Delete the to-do and its file.
     */
    public function destroy(Todo $todo): RedirectResponse
    {
        $todo->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('To-do deleted.')]);

        return to_route('day');
    }

    /**
     * Get the rule that keeps a "Y-m-d\TH:i" time within the days a to-do can be due.
     */
    protected function notTooFarAhead(User $user): string
    {
        return 'before_or_equal:'.$user->latestDueAt()->format('Y-m-d\TH:i');
    }

    /**
     * Get the message shown when a time is further out than a to-do can be.
     *
     * @return array<string, string>
     */
    protected function tooFarAheadMessages(User $user): array
    {
        return [
            'due_at.before_or_equal' => __('Later can remind you up to :count days ahead, so until :day at midnight.', [
                'count' => Todo::MAX_DAYS_AHEAD,
                'day' => $user->latestDueAt()->format('l j F'),
            ]),
        ];
    }
}
