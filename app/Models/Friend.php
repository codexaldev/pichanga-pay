<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Friend extends Model
{
    protected $fillable = [
        'name',
        'nick',
        'phone',
        'paid_since_reward',
        'total_played',
        'total_paid',
    ];

    protected $casts = [
        'paid_since_reward' => 'integer',
        'total_played' => 'integer',
        'total_paid' => 'integer',
    ];

    public function matchEntries(): HasMany
    {
        return $this->hasMany(PichangaMatchPlayer::class);
    }
}
