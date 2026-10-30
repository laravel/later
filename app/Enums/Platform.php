<?php

namespace App\Enums;

enum Platform: string
{
    case Slack = 'slack';
    case Telegram = 'telegram';
    case GitHub = 'github';

    /**
     * Get the platform of the given Converse connection, or null for the web and the terminal.
     */
    public static function fromConnection(string $connection): ?self
    {
        return self::tryFrom((string) config("converse.connections.{$connection}.driver"));
    }

    /**
     * Get the platforms that can deliver to-dos in a direct message.
     *
     * @return list<self>
     */
    public static function deliverable(): array
    {
        return array_values(array_filter(self::cases(), fn (self $platform) => $platform->canDeliver()));
    }

    /**
     * Get the name of the Converse connection for the platform.
     */
    public function connection(): string
    {
        return $this->value;
    }

    public function label(): string
    {
        return match ($this) {
            self::Slack => 'Slack',
            self::Telegram => 'Telegram',
            self::GitHub => 'GitHub',
        };
    }

    /**
     * Determine if the platform can send to-dos in a direct message.
     */
    public function canDeliver(): bool
    {
        return $this !== self::GitHub;
    }

    /**
     * Determine if the platform renders the buttons and menus of a card, so a person can answer by clicking.
     */
    public function hasClickableCards(): bool
    {
        return $this !== self::GitHub;
    }

    /**
     * Determine if the bot may post a nudge in a thread on the platform.
     */
    public function canNudge(): bool
    {
        return $this !== self::Telegram;
    }
}
