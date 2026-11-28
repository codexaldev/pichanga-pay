<?php

namespace App\Services;

use App\Models\AppSetting;
use App\Models\Friend;
use App\Models\PichangaMatch;
use App\Models\PichangaMatchPlayer;
use App\Models\Venue;
use Illuminate\Support\Facades\DB;

class PichangaBootstrapService
{
    public static function seedDemoData(): void
    {
        DB::transaction(function (): void {
            PichangaMatchPlayer::query()->delete();
            PichangaMatch::query()->delete();
            Friend::query()->delete();
            Venue::query()->delete();

            $settings = AppSetting::current();
            $settings->update([
                'default_fee' => 10.0,
                'default_field_cost' => 120.0,
                'reward_goal' => 6,
            ]);

            Venue::query()->create(['name' => 'Gras Los Olivos - Cancha 1']);
            Venue::query()->create(['name' => 'Complejo San Martín - Cancha 2']);

            $friendsData = [
                ['name' => 'Carlos Mendoza', 'nick' => 'El Flaco', 'phone' => '', 'paid_since_reward' => 6, 'total_played' => 6, 'total_paid' => 6],
                ['name' => 'Diego Quispe', 'nick' => 'Cabezón', 'phone' => '', 'paid_since_reward' => 6, 'total_played' => 6, 'total_paid' => 6],
                ['name' => 'Luis Vargas', 'nick' => 'Lucho', 'phone' => '', 'paid_since_reward' => 5, 'total_played' => 5, 'total_paid' => 5],
                ['name' => 'Mateo Rojas', 'nick' => 'Mati', 'phone' => '', 'paid_since_reward' => 3, 'total_played' => 3, 'total_paid' => 3],
                ['name' => 'Jorge Salazar', 'nick' => 'Chato', 'phone' => '', 'paid_since_reward' => 1, 'total_played' => 1, 'total_paid' => 1],
            ];

            $createdFriends = collect($friendsData)->map(fn (array $f) => Friend::query()->create($f));

            // Partido histórico de ejemplo hace 7 días
            $sevenDaysAgo = now()->subDays(7);
            $sevenDaysIso = $sevenDaysAgo->toDateString();
            $sevenDaysShort = $sevenDaysAgo->format('d/m/Y');

            $historyMatch = PichangaMatch::query()->create([
                'status' => 'completed',
                'venue' => 'Gras Los Olivos - Cancha 1',
                'match_date' => $sevenDaysIso,
                'start_time' => '20:00',
                'end_time' => '21:00',
                'field_cost' => 120.0,
                'fee_per_player' => 10.0,
                'total_collected' => 40.00,
                'closed_at_label' => "{$sevenDaysShort} 21:10",
            ]);

            $historyPlayers = [
                ['friend' => $createdFriends[0], 'method' => 'Yape/Plin', 'time' => '21:02'],
                ['friend' => $createdFriends[1], 'method' => 'Efectivo', 'time' => '21:05'],
                ['friend' => $createdFriends[2], 'method' => 'Yape/Plin', 'time' => '21:06'],
                ['friend' => $createdFriends[3], 'method' => 'Efectivo', 'time' => '21:08'],
            ];

            foreach ($historyPlayers as $hp) {
                $historyMatch->players()->create([
                    'friend_id' => $hp['friend']->id,
                    'friend_name' => $hp['friend']->name,
                    'status' => 'paid',
                    'method' => $hp['method'],
                    'amount' => 10.00,
                    'paid_at_date' => $sevenDaysShort,
                    'paid_at_time' => $hp['time'],
                ]);
            }

            // Partido activo de hoy
            $activeMatch = PichangaMatch::query()->create([
                'status' => 'active',
                'venue' => 'Gras Los Olivos - Cancha 1',
                'match_date' => now()->toDateString(),
                'start_time' => '20:00',
                'end_time' => '21:00',
                'field_cost' => 120.0,
                'fee_per_player' => 10.0,
                'total_collected' => 0.00,
            ]);

            foreach ($createdFriends->take(4) as $friend) {
                $activeMatch->players()->create([
                    'friend_id' => $friend->id,
                    'friend_name' => $friend->name,
                    'status' => 'pending',
                    'method' => null,
                    'amount' => 10.00,
                    'paid_at_date' => null,
                    'paid_at_time' => null,
                ]);
            }
        });
    }

    public static function clearAllData(): void
    {
        DB::transaction(function (): void {
            PichangaMatchPlayer::query()->delete();
            PichangaMatch::query()->delete();
            Friend::query()->delete();
            Venue::query()->delete();

            Venue::query()->create(['name' => 'Gras Los Olivos - Cancha 1']);
            Venue::query()->create(['name' => 'Complejo San Martín - Cancha 2']);

            $settings = AppSetting::current();

            PichangaMatch::query()->create([
                'status' => 'active',
                'venue' => 'Gras Los Olivos - Cancha 1',
                'match_date' => now()->toDateString(),
                'start_time' => '20:00',
                'end_time' => '21:00',
                'field_cost' => $settings->default_field_cost,
                'fee_per_player' => $settings->default_fee,
                'total_collected' => 0.00,
            ]);
        });
    }
}
