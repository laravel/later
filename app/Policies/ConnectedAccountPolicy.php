<?php

namespace App\Policies;

use App\Enums\Platform;
use App\Models\ConnectedAccount;
use App\Models\User;

class ConnectedAccountPolicy
{
    /**
     * Determine whether the user can disconnect the account.
     */
    public function delete(User $user, ConnectedAccount $connectedAccount): bool
    {
        return $connectedAccount->user()->is($user) && $connectedAccount->platform !== Platform::GitHub;
    }
}
