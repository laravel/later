<?php

namespace App\Listeners;

use App\Enums\Platform;
use App\Enums\TodoEventType;
use App\Models\ConnectedAccount;
use App\Models\Todo;
use App\Models\User;
use Laravel\Converse\Contracts\Drivers\SuppliesParticipant;
use Laravel\Converse\Drivers\Terminal\TerminalDriver;
use Laravel\Converse\Events\ApprovalResolved;
use Laravel\Converse\Events\WebApprovalResolved;
use Laravel\Converse\Thread;
use Laravel\Converse\User as ConverseUser;

class RecordApprovalDecision
{
    /**
     * The tools that act on to-dos, with the name of their action in the history.
     *
     * @var array<string, string>
     */
    public const array TOOLS = [
        'delete_todo' => 'Delete',
        'nudge' => 'Nudge',
        'reschedule_todos' => 'Move',
    ];

    /**
     * Record each decision on the to-dos the approved or rejected tool call was about.
     */
    public function handle(ApprovalResolved|WebApprovalResolved $event): void
    {
        $user = $this->userFor($event);

        if ($user === null) {
            return;
        }

        $place = $this->placeOf($event->thread());

        foreach ($this->decisions($event) as [$tool, $arguments, $verdict]) {
            if (! isset(self::TOOLS[$tool])) {
                continue;
            }

            $user->todos()
                ->whereKey($this->todoIds($arguments))
                ->get()
                ->each(fn (Todo $todo) => $todo->record(
                    TodoEventType::Approval,
                    self::TOOLS[$tool]." {$verdict} on {$place}",
                ));
        }
    }

    /**
     * Get the tool, the arguments and the verdict of each decided tool call.
     *
     * @return list<array{string, array<string, mixed>, string}>
     */
    protected function decisions(ApprovalResolved|WebApprovalResolved $event): array
    {
        $decisions = [];

        if ($event instanceof ApprovalResolved) {
            foreach ($event->approval()->tools() as $tool) {
                $decisions[] = [$tool->name(), $tool->arguments(), ($event->decisions()[$tool->id()] ?? false) ? 'approved' : 'rejected'];
            }
        } else {
            foreach ($event->approvals() as $approval) {
                $decision = $event->decisionFor($approval->id);

                if ($decision !== null) {
                    $decisions[] = [$approval->tool, $decision->arguments ?? $approval->arguments, match (true) {
                        $decision->isEdited() => 'approved with changes',
                        $decision->isApproved() => 'approved',
                        default => 'rejected',
                    }];
                }
            }
        }

        return $decisions;
    }

    /**
     * Get the IDs of the to-dos in the arguments of a tool call.
     *
     * @param  array<string, mixed>  $arguments
     * @return list<int>
     */
    protected function todoIds(array $arguments): array
    {
        $ids = [$arguments['todo_id'] ?? null, ...(array) ($arguments['todo_ids'] ?? [])];

        return array_values(array_map(intval(...), array_filter($ids, is_numeric(...))));
    }

    /**
     * Get the user whose to-dos the approval was about, the only person who may answer it.
     */
    protected function userFor(ApprovalResolved|WebApprovalResolved $event): ?User
    {
        if ($event instanceof WebApprovalResolved) {
            $owner = $event->owner();

            return $owner instanceof User ? $owner : null;
        }

        $thread = $event->thread();

        if (($driver = $thread->driver()) instanceof SuppliesParticipant) {
            return ($participant = $driver->participant()) instanceof User ? $participant : null;
        }

        return ConnectedAccount::userFor($thread, $thread->user() ?? ConverseUser::anonymous());
    }

    /**
     * Get the name of the place the approval was answered in.
     */
    protected function placeOf(Thread $thread): string
    {
        return Platform::fromConnection($thread->connection())?->label()
            ?? ($thread->connection() === TerminalDriver::CONNECTION ? 'Terminal' : 'Web');
    }
}
