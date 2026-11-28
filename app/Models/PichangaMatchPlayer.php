<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PichangaMatchPlayer extends Model
{
    protected $fillable = [
        'pichanga_match_id',
        'friend_id',
        'friend_name',
        'status',
        'method',
        'amount',
        'paid_at_date',
        'paid_at_time',
    ];

    protected $casts = [
        'amount' => 'float',
    ];

    public function match(): BelongsTo
    {
        return $this->belongsTo(PichangaMatch::class, 'pichanga_match_id');
    }

    public function friend(): BelongsTo
    {
        return $this->belongsTo(Friend::class);
    }
}
