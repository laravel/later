<?php

namespace App\Policies;

use App\Models\Todo;
use App\Models\User;

class TodoPolicy
{
    /**
     * Determine whether the user can see the to-do and its file.
     */
    public function view(User $user, Todo $todo): bool
    {
        return $todo->user_id === $user->id;
    }

    /**
     * Determine whether the user can move, snooze or finish the to-do.
     */
    public function update(User $user, Todo $todo): bool
    {
        return $todo->user_id === $user->id;
    }

    /**
     * Determine whether the user can delete the to-do.
     */
    public function delete(User $user, Todo $todo): bool
    {
        return $todo->user_id === $user->id;
    }
}
