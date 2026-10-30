<?php

namespace App\Models;

use App\Enums\TodoEventType;
use Database\Factories\TodoEventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $todo_id
 * @property TodoEventType $type
 * @property string $summary
 * @property Carbon $created_at
 */
#[Fillable(['type', 'summary'])]
class TodoEvent extends Model
{
    /** @use HasFactory<TodoEventFactory> */
    use HasFactory;

    /**
     * The events are never changed, so they have no update timestamp.
     */
    public const UPDATED_AT = null;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => TodoEventType::class,
        ];
    }

    /**
     * Get the to-do the event happened to.
     *
     * @return BelongsTo<Todo, $this>
     */
    public function todo(): BelongsTo
    {
        return $this->belongsTo(Todo::class);
    }

    /**
     * @return array{at: string, summary: string}
     */
    public function toSummary(string $timezone): array
    {
        return [
            'at' => $this->created_at->setTimezone($timezone)->format('Y-m-d H:i'),
            'summary' => $this->summary,
        ];
    }
}
