<?php

namespace App\Bots;

use App\Enums\Platform;
use App\Enums\Snooze;
use App\Models\ConnectedAccount;
use App\Models\Todo;
use App\Models\User;
use Illuminate\Support\Str;
use Laravel\Converse\AgentBot;
use Laravel\Converse\Ai\AgentRunner;
use Laravel\Converse\BotEvents\Action;
use Laravel\Converse\BotEvents\Command;
use Laravel\Converse\BotEvents\Reaction;
use Laravel\Converse\BotRegistrar;
use Laravel\Converse\Cards\Card;
use Laravel\Converse\Contracts\BotEvent;
use Laravel\Converse\Contracts\Drivers\SuppliesParticipant;
use Laravel\Converse\Contracts\HandlesActions;
use Laravel\Converse\Contracts\HandlesCommands;
use Laravel\Converse\Contracts\HandlesReactions;
use Laravel\Converse\Enums\Capability;
use Laravel\Converse\Enums\Emoji;
use Laravel\Converse\Thread;

class LaterBot implements HandlesActions, HandlesCommands, HandlesReactions
{
    public const string DONE_ACTION = 'done';

    public const string SNOOZE_ACTION = 'snooze';

    /**
     * The prefix of the action IDs on the cards the agent sends to ask a question, which keeps them apart from the to-do buttons.
     */
    public const string ASK_ACTION_PREFIX = 'ask:';

    /**
     * The name of the Slack slash command, which takes the subcommand as its text, such as "/later today".
     */
    public const string COMMAND = 'later';

    /**
     * Remember which to-do a delivered card belongs to, so a reaction on the card can find it.
     *
     * The key lives on the channel, since Slack reports a reaction in a thread named after the message.
     */
    public static function rememberDelivery(Thread $thread, string $messageId, Todo $todo): void
    {
        $thread->forChannel()->putMeta(self::deliveryKey($messageId), $todo->id);
    }

    /**
     * Find the to-do that was delivered as the given message.
     */
    public static function deliveredTodo(Thread $thread, string $messageId): ?Todo
    {
        $id = $thread->forChannel()->meta(self::deliveryKey($messageId));

        return $id === null ? null : Todo::with('user')->find((int) $id);
    }

    /**
     * Get the metadata key of a delivered message, without the dots of Slack timestamps that "meta" reads as nesting.
     */
    protected static function deliveryKey(string $messageId): string
    {
        return 'delivered:'.str_replace('.', '_', $messageId);
    }

    /**
     * Handle a slash command in PHP, without the agent: "/later today" on Slack, "/today" everywhere else.
     */
    public function handleCommand(Command $command): void
    {
        $name = $command->name() === self::COMMAND
            ? Str::lower(Str::before(Str::trim($command->text()), ' '))
            : Str::lower($command->name());

        $user = $this->userFor($command);

        $reply = match (true) {
            $user === null => null,
            $name === 'today' => TodoCard::today($user),
            default => 'I know one command: '.($command->name() === self::COMMAND ? '`/later today`' : '`/today`').'. For anything else, just write to me.',
        };

        if ($reply === null) {
            return;
        }

        if ($command->isDirectMessage() || ! $command->thread()->supports(Capability::SendEphemeralMessage)) {
            $command->thread()->send($reply);

            return;
        }

        $command->thread()->sendEphemeral($reply, $command->user());
    }

    /**
     * Finish a delivered to-do when its owner reacts to the card with a ✅.
     */
    public function handleReaction(Reaction $reaction): void
    {
        if (! $reaction->isAdded() || ! $reaction->is(Emoji::Check) || $reaction->messageId() === null) {
            return;
        }

        $todo = self::deliveredTodo($reaction->thread(), $reaction->messageId());
        $user = ConnectedAccount::userFor($reaction->thread(), $reaction->user());

        if ($todo === null || $user === null || $user->cannot('update', $todo) || $todo->completed_at !== null) {
            return;
        }

        $todo->complete('Done with a ✅ on '.Platform::fromConnection($reaction->thread()->connection())?->label());

        $reaction->thread()->forChannel()->forgetMeta(self::deliveryKey($reaction->messageId()));

        if ($reaction->thread()->supports(Capability::EditMessage)) {
            $reaction->thread()->edit($reaction->messageId(), TodoCard::resolved($todo, '✅ Done.'));
        }
    }

    /**
     * Handle a click on a button or a pick in the snooze menu of a delivered to-do, in PHP, without the agent.
     *
     * The menu's option values carry "{todo id}:{snooze}", while buttons carry the to-do ID.
     * Any other click answers a question the agent asked on a card, so it goes back to the agent.
     */
    public function handleAction(Action $action): void
    {
        if (! $this->isTodoAction($action)) {
            $this->answerWithAgent($action);

            return;
        }

        [$todoId, $snooze] = match (true) {
            $action->actionId() === self::SNOOZE_ACTION => [Str::before((string) $action->value(), ':'), Snooze::tryFrom(Str::after((string) $action->value(), ':'))],
            $action->actionId() === self::DONE_ACTION => [(string) $action->value(), null],
            default => [(string) $action->value(), Snooze::tryFrom($action->actionId())],
        };

        if ($snooze === null && $action->actionId() !== self::DONE_ACTION) {
            return;
        }

        $user = ConnectedAccount::userFor($action->thread(), $action->user());
        $todo = Todo::with('user')->find((int) $todoId);

        if ($user === null || $todo === null || $user->cannot('update', $todo)) {
            return;
        }

        if ($action->messageId() !== null) {
            $action->thread()->forChannel()->forgetMeta(self::deliveryKey($action->messageId()));
        }

        if ($snooze === null) {
            $todo->complete('Done from '.Platform::fromConnection($action->thread()->connection())?->label());

            $this->replaceCard($action, TodoCard::resolved($todo, '✅ Done.'));

            return;
        }

        $todo->snooze($snooze);

        $this->replaceCard($action, TodoCard::resolved(
            $todo,
            '⏰ Snoozed until '.$todo->due_at->setTimezone($user->timezone)->format('D H:i').'.',
        ));
    }

    /**
     * Hand the click to the agent as a new turn, as Converse does for agent bots without a handler for actions.
     */
    protected function answerWithAgent(Action $action): void
    {
        $bot = app(BotRegistrar::class)->get((string) $action->thread()->bot());

        if ($bot instanceof AgentBot) {
            app(AgentRunner::class)->handleAction($bot, $action, $action->thread());
        }
    }

    /**
     * Determine if the click came from the card of a delivered to-do.
     */
    protected function isTodoAction(Action $action): bool
    {
        return ! Str::startsWith($action->actionId(), self::ASK_ACTION_PREFIX)
            && (in_array($action->actionId(), [self::DONE_ACTION, self::SNOOZE_ACTION], true) || Snooze::tryFrom($action->actionId()) !== null);
    }

    /**
     * Replace the delivered card with the outcome of the click.
     */
    protected function replaceCard(Action $action, Card $card): void
    {
        if ($action->messageId() !== null && $action->thread()->supports(Capability::EditMessage)) {
            $action->thread()->edit($action->messageId(), $card);

            return;
        }

        $action->thread()->send($card);
    }

    /**
     * Find the user behind the event: the connected account on a platform, the signed-in
     * user in the web chat, or the user the terminal chat was started with.
     */
    protected function userFor(BotEvent $event): ?User
    {
        if (Platform::fromConnection($event->thread()->connection()) !== null) {
            return ConnectedAccount::userFor($event->thread(), $event->user());
        }

        if (($driver = $event->thread()->driver()) instanceof SuppliesParticipant) {
            return ($participant = $driver->participant()) instanceof User ? $participant : null;
        }

        return $event->user()->isAnonymous() ? null : User::find($event->user()->id());
    }
}
