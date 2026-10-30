<?php

namespace App\Enums;

enum TodoEventType: string
{
    case Saved = 'saved';
    case Delivered = 'delivered';
    case Snoozed = 'snoozed';
    case Completed = 'completed';
    case Approval = 'approval';
}
