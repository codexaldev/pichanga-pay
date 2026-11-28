<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use App\Models\Friend;
use App\Models\PichangaMatch;
use App\Models\Venue;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class MatchController extends Controller
{
    public function index(): Response
    {
        $match = PichangaMatch::active()->load('players.friend');
        $friends = Friend::query()
            ->orderByDesc('paid_since_reward')
            ->orderBy('name')
            ->get();
        $venues = Venue::query()->orderByDesc('id')->pluck('name')->values();

        return Inertia::render('Match/Index', [
            'currentMatch' => [
                'id' => $match->id,
                'venue' => $match->venue,
                'date' => $match->match_date,
                'startTime' => $match->start_time,
                'endTime' => $match->end_time,
                'fieldCost' => (float) $match->field_cost,
                'feePerPlayer' => (float) $match->fee_per_player,
                'players' => $match->players
                    ->filter(fn ($p) => $p->friend !== null)
                    ->values()
                    ->map(fn ($p) => [
                        'id' => $p->id,
                        'friendId' => $p->friend_id,
                        'status' => $p->status,
                        'method' => $p->method,
                        'amount' => (float) $p->amount,
                        'paidAtDate' => $p->paid_at_date,
                        'paidAtTime' => $p->paid_at_time,
                    ]),
            ],
            'friends' => $friends->map(fn (Friend $f) => [
                'id' => $f->id,
                'name' => $f->name,
                'nick' => $f->nick ?? '',
                'phone' => $f->phone ?? '',
                'paidSinceReward' => (int) $f->paid_since_reward,
                'totalPlayed' => (int) $f->total_played,
                'totalPaid' => (int) $f->total_paid,
            ]),
            'venues' => $venues,
        ]);
    }

    public function updateMeta(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'venue' => ['nullable', 'string', 'max:150'],
            'date' => ['required', 'string', 'size:10'],
            'startTime' => ['required', 'string', 'size:5'],
            'endTime' => ['required', 'string', 'size:5'],
            'fieldCost' => ['required', 'numeric', 'min:0'],
            'feePerPlayer' => ['required', 'numeric', 'min:0'],
            'saveVenue' => ['sometimes', 'boolean'],
        ]);

        $venue = trim((string) ($data['venue'] ?? '')) ?: 'Cancha por definir';
        $fieldCost = max(0, round((float) $data['fieldCost'], 1));
        $feePerPlayer = max(0, round((float) $data['feePerPlayer'], 1));

        $match = PichangaMatch::active();
        $match->update([
            'venue' => $venue,
            'match_date' => $data['date'],
            'start_time' => $data['startTime'],
            'end_time' => $data['endTime'],
            'field_cost' => $fieldCost,
            'fee_per_player' => $feePerPlayer,
        ]);

        $match->players()
            ->where('status', 'pending')
            ->update(['amount' => $feePerPlayer]);

        if (! empty($data['saveVenue']) && $venue !== 'Cancha por definir') {
            Venue::query()->firstOrCreate(['name' => $venue]);
        }

        return back();
    }

    public function divideCost(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'fieldCost' => ['required', 'numeric', 'min:0'],
        ]);

        $match = PichangaMatch::active();
        $cantidadJugadores = $match->players()->whereNotNull('friend_id')->count();

        if ($cantidadJugadores === 0) {
            return $this->backWithToast('Primero agrega asistentes al partido');
        }

        $costoCancha = max(0, (float) $data['fieldCost']);
        $cuotaRedondeada = ceil(($costoCancha / $cantidadJugadores) * 10 - 1e-9) / 10;
        $cuotaFinal = round($cuotaRedondeada, 1);

        $match->update([
            'field_cost' => $costoCancha,
            'fee_per_player' => $cuotaFinal,
        ]);

        $match->players()->update(['amount' => $cuotaFinal]);

        $formattedFee = 'S/ '.number_format($cuotaFinal, 2, '.', '');

        return $this->backWithToast("Cuota calculada: {$formattedFee} ({$costoCancha} ÷ {$cantidadJugadores})");
    }

    public function togglePlayer(Friend $friend): RedirectResponse
    {
        $match = PichangaMatch::active();
        $existing = $match->players()->where('friend_id', $friend->id)->first();

        if ($existing) {
            $existing->delete();
        } else {
            $match->players()->create([
                'friend_id' => $friend->id,
                'friend_name' => $friend->name,
                'status' => 'pending',
                'method' => null,
                'amount' => $match->fee_per_player,
                'paid_at_date' => null,
                'paid_at_time' => null,
            ]);
        }

        return back();
    }

    public function quickAddPlayer(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
        ]);

        $name = trim($data['name']);
        if ($name === '') {
            return back();
        }

        $match = PichangaMatch::active();

        DB::transaction(function () use ($name, $match): void {
            $friend = Friend::query()->create([
                'name' => $name,
                'nick' => '',
                'phone' => '',
                'paid_since_reward' => 0,
                'total_played' => 0,
                'total_paid' => 0,
            ]);

            $match->players()->create([
                'friend_id' => $friend->id,
                'friend_name' => $friend->name,
                'status' => 'pending',
                'method' => null,
                'amount' => $match->fee_per_player,
                'paid_at_date' => null,
                'paid_at_time' => null,
            ]);
        });

        return $this->backWithToast("{$name} agregado al grupo y al partido");
    }

    public function setPayment(Request $request, Friend $friend): RedirectResponse
    {
        $data = $request->validate([
            'method' => ['required', 'in:Efectivo,Yape/Plin'],
        ]);

        $match = PichangaMatch::active();
        $entry = $match->players()->where('friend_id', $friend->id)->first();

        if (! $entry) {
            return back();
        }

        if ($entry->status === 'paid' && $entry->method === $data['method']) {
            $entry->update([
                'status' => 'pending',
                'method' => null,
                'amount' => $match->fee_per_player,
                'paid_at_date' => null,
                'paid_at_time' => null,
            ]);

            return back();
        }

        $amount = (float) $match->fee_per_player;
        $entry->update([
            'status' => 'paid',
            'method' => $data['method'],
            'amount' => $amount,
            'paid_at_date' => now()->format('d/m/Y'),
            'paid_at_time' => now()->format('H:i'),
        ]);

        $formatted = 'S/ '.number_format($amount, 2, '.', '');

        return $this->backWithToast("{$friend->name} pagó {$formatted} ({$data['method']})");
    }

    public function removePlayer(Friend $friend): RedirectResponse
    {
        $match = PichangaMatch::active();
        $match->players()->where('friend_id', $friend->id)->delete();

        return back();
    }

    public function finish(): RedirectResponse
    {
        $match = PichangaMatch::active()->load('players.friend');

        if ($match->players->isEmpty()) {
            return back();
        }

        $settings = AppSetting::current();
        $goal = max(2, (int) $settings->reward_goal);
        $totalCollected = 0.0;
        $newlyReached = [];
        $savedDate = $match->match_date ?: now()->toDateString();

        DB::transaction(function () use ($match, $settings, $goal, &$totalCollected, &$newlyReached): void {
            foreach ($match->players as $entry) {
                $friend = $entry->friend;
                $isPaid = $entry->status === 'paid';
                $amount = $isPaid ? (float) $entry->amount : 0.0;

                if ($friend) {
                    $friend->total_played = (int) $friend->total_played + 1;
                    if ($isPaid) {
                        $friend->total_paid = (int) $friend->total_paid + 1;
                        $friend->paid_since_reward = (int) $friend->paid_since_reward + 1;
                        $totalCollected += $amount;
                        if ($friend->paid_since_reward === $goal) {
                            $newlyReached[] = $friend->name;
                        }
                    }
                    $friend->save();
                }

                $entry->update([
                    'friend_name' => $friend ? $friend->name : $entry->friend_name,
                    'method' => $isPaid ? $entry->method : 'Sin registro',
                    'amount' => $amount,
                ]);
            }

            $match->update([
                'status' => 'completed',
                'total_collected' => $totalCollected,
                'closed_at_label' => now()->format('d/m/Y H:i'),
            ]);

            PichangaMatch::query()->create([
                'status' => 'active',
                'venue' => $match->venue,
                'match_date' => now()->toDateString(),
                'start_time' => $match->start_time ?: '20:00',
                'end_time' => $match->end_time ?: '21:00',
                'field_cost' => $settings->default_field_cost,
                'fee_per_player' => $settings->default_fee,
                'total_collected' => 0.00,
            ]);
        });

        $toast = count($newlyReached) > 0
            ? "Guardado · Completaron {$goal} partidos: ".implode(', ', $newlyReached)
            : 'Partido guardado en el calendario';

        $monthParam = substr($savedDate, 0, 7);

        return redirect()
            ->route('calendar.index', ['month' => $monthParam])
            ->with('toast', $toast)
            ->with('toast_id', (string) microtime(true));
    }

    private function backWithToast(string $message): RedirectResponse
    {
        return back()
            ->with('toast', $message)
            ->with('toast_id', (string) microtime(true));
    }
}
