<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AppSetting extends Model
{
    protected $fillable = [
        'default_fee',
        'default_field_cost',
        'reward_goal',
    ];

    protected $casts = [
        'default_fee' => 'float',
        'default_field_cost' => 'float',
        'reward_goal' => 'integer',
    ];

    public static function current(): self
    {
        return static::query()->firstOrCreate(
            ['id' => 1],
            [
                'default_fee' => 10.0,
                'default_field_cost' => 120.0,
                'reward_goal' => 6,
            ]
        );
    }
}
