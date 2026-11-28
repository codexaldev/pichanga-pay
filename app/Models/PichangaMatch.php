<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PichangaMatch extends Model
{
    protected $fillable = [
        'status',
        'venue',
        'match_date',
        'start_time',
        'end_time',
        'field_cost',
        'fee_per_player',
        'total_collected',
        'closed_at_label',
    ];

    protected $casts = [
        'field_cost' => 'float',
        'fee_per_player' => 'float',
        'total_collected' => 'float',
    ];

    public function players(): HasMany
    {
        return $this->hasMany(PichangaMatchPlayer::class)->orderBy('id');
    }

    public static function active(): self
    {
        $match = static::query()->where('status', 'active')->latest('id')->first();
        if ($match) {
            return $match;
        }

        $settings = AppSetting::current();

        return static::query()->create([
            'status' => 'active',
            'venue' => Venue::query()->latest('id')->value('name') ?? 'Gras Los Olivos - Cancha 1',
            'match_date' => now()->toDateString(),
            'start_time' => '20:00',
            'end_time' => '21:00',
            'field_cost' => $settings->default_field_cost,
            'fee_per_player' => $settings->default_fee,
            'total_collected' => 0,
        ]);
    }
}
