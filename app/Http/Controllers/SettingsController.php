<?php

namespace App\Http\Controllers;

use App\Models\AppSetting;
use App\Models\Friend;
use App\Models\PichangaMatch;
use App\Models\PichangaMatchPlayer;
use App\Models\Venue;
use App\Services\PichangaBootstrapService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SettingsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Settings/Index');
    }

    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'defaultFee' => ['required', 'numeric', 'min:0'],
            'defaultFieldCost' => ['required', 'numeric', 'min:0'],
            'rewardGoal' => ['required', 'integer', 'min:2', 'max:20'],
        ]);

        AppSetting::current()->update([
            'default_fee' => max(0, round((float) $data['defaultFee'], 1)),
            'default_field_cost' => max(0, round((float) $data['defaultFieldCost'], 1)),
            'reward_goal' => (int) $data['rewardGoal'],
        ]);

        return $this->backWithToast('Ajustes guardados');
    }

    public function resetCycle(): RedirectResponse
    {
        Friend::query()->update(['paid_since_reward' => 0]);

        return $this->backWithToast('Nuevo ciclo 0/6 iniciado');
    }

    public function exportBackup(): StreamedResponse
    {
        $settings = AppSetting::current();
        $venues = Venue::query()->orderByDesc('id')->pluck('name')->values()->all();
        $friends = Friend::query()->orderBy('id')->get();
        $activeMatch = PichangaMatch::active()->load('players');
        $history = PichangaMatch::query()
            ->where('status', 'completed')
            ->with('players')
            ->orderByDesc('match_date')
            ->orderByDesc('id')
            ->get();

        $payload = [
            'settings' => [
                'defaultFee' => (float) $settings->default_fee,
                'defaultFieldCost' => (float) $settings->default_field_cost,
                'rewardGoal' => (int) $settings->reward_goal,
            ],
            'venues' => $venues,
            'friends' => $friends->map(fn (Friend $f) => [
                'id' => $f->id,
                'name' => $f->name,
                'nick' => $f->nick ?? '',
                'phone' => $f->phone ?? '',
                'paidSinceReward' => (int) $f->paid_since_reward,
                'totalPlayed' => (int) $f->total_played,
                'totalPaid' => (int) $f->total_paid,
            ])->all(),
            'currentMatch' => [
                'venue' => $activeMatch->venue,
                'date' => $activeMatch->match_date,
                'startTime' => $activeMatch->start_time,
                'endTime' => $activeMatch->end_time,
                'fieldCost' => (float) $activeMatch->field_cost,
                'feePerPlayer' => (float) $activeMatch->fee_per_player,
                'players' => $activeMatch->players->map(fn ($p) => [
                    'friendId' => $p->friend_id,
                    'status' => $p->status,
                    'method' => $p->method,
                    'amount' => (float) $p->amount,
                    'paidAtDate' => $p->paid_at_date,
                    'paidAtTime' => $p->paid_at_time,
                ])->all(),
            ],
            'history' => $history->map(fn (PichangaMatch $m) => [
                'id' => $m->id,
                'venue' => $m->venue,
                'date' => $m->match_date,
                'startTime' => $m->start_time,
                'endTime' => $m->end_time,
                'closedAt' => $m->closed_at_label,
                'fieldCost' => (float) $m->field_cost,
                'feePerPlayer' => (float) $m->fee_per_player,
                'totalCollected' => (float) $m->total_collected,
                'players' => $m->players->map(fn ($p) => [
                    'friendId' => $p->friend_id,
                    'friendName' => $p->friend_name,
                    'status' => $p->status,
                    'method' => $p->method ?? 'Sin registro',
                    'amount' => (float) $p->amount,
                    'paidAtDate' => $p->paid_at_date,
                    'paidAtTime' => $p->paid_at_time,
                ])->all(),
            ])->all(),
        ];

        $filename = 'pichangapay-respaldo-'.now()->toDateString().'.json';

        return response()->streamDownload(function () use ($payload): void {
            echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        }, $filename, [
            'Content-Type' => 'application/json; charset=UTF-8',
        ]);
    }

    public function importBackup(Request $request): RedirectResponse
    {
        $request->validate([
            'backup' => ['required', 'file', 'max:5120'],
        ]);

        $raw = $request->file('backup')->get();
        $imported = json_decode($raw, true);

        if (! is_array($imported) || ! isset($imported['friends']) || ! is_array($imported['friends']) || ! isset($imported['currentMatch']) || ! is_array($imported['currentMatch'])) {
            return $this->backWithToast('El archivo no es un respaldo válido');
        }

        DB::transaction(function () use ($imported): void {
            PichangaMatchPlayer::query()->delete();
            PichangaMatch::query()->delete();
            Friend::query()->delete();
            Venue::query()->delete();

            $settingsInput = $imported['settings'] ?? [];
            $settings = AppSetting::current();
            $settings->update([
                'default_fee' => max(0, round((float) ($settingsInput['defaultFee'] ?? 10), 1)),
                'default_field_cost' => max(0, round((float) ($settingsInput['defaultFieldCost'] ?? 120), 1)),
                'reward_goal' => max(2, min(20, (int) ($settingsInput['rewardGoal'] ?? 6))),
            ]);

            foreach (($imported['venues'] ?? []) as $venueName) {
                $clean = trim((string) $venueName);
                if ($clean !== '') {
                    Venue::query()->firstOrCreate(['name' => $clean]);
                }
            }

            $friendIdMap = [];
            $friendNameMap = [];
            foreach ($imported['friends'] as $f) {
                $created = Friend::query()->create([
                    'name' => trim((string) ($f['name'] ?? 'Amigo')) ?: 'Amigo',
                    'nick' => trim((string) ($f['nick'] ?? '')),
                    'phone' => trim((string) ($f['phone'] ?? '')),
                    'paid_since_reward' => max(0, (int) ($f['paidSinceReward'] ?? 0)),
                    'total_played' => max(0, (int) ($f['totalPlayed'] ?? 0)),
                    'total_paid' => max(0, (int) ($f['totalPaid'] ?? 0)),
                ]);
                if (isset($f['id'])) {
                    $friendIdMap[(string) $f['id']] = $created->id;
                    $friendNameMap[(string) $f['id']] = $created->name;
                }
            }

            $cm = $imported['currentMatch'];
            $start = (string) ($cm['startTime'] ?? $cm['time'] ?? '20:00');
            $activeMatch = PichangaMatch::query()->create([
                'status' => 'active',
                'venue' => trim((string) ($cm['venue'] ?? 'Cancha')) ?: 'Cancha',
                'match_date' => (string) ($cm['date'] ?? now()->toDateString()),
                'start_time' => $start,
                'end_time' => (string) ($cm['endTime'] ?? $this->addOneHour($start)),
                'field_cost' => max(0, round((float) ($cm['fieldCost'] ?? $settings->default_field_cost), 1)),
                'fee_per_player' => max(0, round((float) ($cm['feePerPlayer'] ?? $settings->default_fee), 1)),
                'total_collected' => 0.00,
            ]);

            foreach (($cm['players'] ?? []) as $p) {
                $oldKey = isset($p['friendId']) ? (string) $p['friendId'] : null;
                if (! $oldKey || ! isset($friendIdMap[$oldKey])) {
                    continue;
                }
                $isPaid = ($p['status'] ?? '') === 'paid';
                $activeMatch->players()->create([
                    'friend_id' => $friendIdMap[$oldKey],
                    'friend_name' => $friendNameMap[$oldKey],
                    'status' => $isPaid ? 'paid' : 'pending',
                    'method' => $isPaid ? ($p['method'] ?? 'Efectivo') : null,
                    'amount' => max(0, (float) ($p['amount'] ?? $activeMatch->fee_per_player)),
                    'paid_at_date' => $isPaid ? ($p['paidAtDate'] ?? null) : null,
                    'paid_at_time' => $isPaid ? ($p['paidAtTime'] ?? null) : null,
                ]);
            }

            foreach (($imported['history'] ?? []) as $hm) {
                $hStart = (string) ($hm['startTime'] ?? $hm['time'] ?? '20:00');
                $historyMatch = PichangaMatch::query()->create([
                    'status' => 'completed',
                    'venue' => trim((string) ($hm['venue'] ?? 'Cancha')) ?: 'Cancha',
                    'match_date' => (string) ($hm['date'] ?? now()->toDateString()),
                    'start_time' => $hStart,
                    'end_time' => (string) ($hm['endTime'] ?? $this->addOneHour($hStart)),
                    'field_cost' => max(0, round((float) ($hm['fieldCost'] ?? 0), 1)),
                    'fee_per_player' => max(0, round((float) ($hm['feePerPlayer'] ?? 0), 1)),
                    'total_collected' => max(0, (float) ($hm['totalCollected'] ?? 0)),
                    'closed_at_label' => $hm['closedAt'] ?? null,
                ]);

                foreach (($hm['players'] ?? []) as $hp) {
                    $oldKey = isset($hp['friendId']) ? (string) $hp['friendId'] : null;
                    $mappedId = ($oldKey && isset($friendIdMap[$oldKey])) ? $friendIdMap[$oldKey] : null;
                    $historyMatch->players()->create([
                        'friend_id' => $mappedId,
                        'friend_name' => (string) ($hp['friendName'] ?? ($oldKey && isset($friendNameMap[$oldKey]) ? $friendNameMap[$oldKey] : 'Amigo')),
                        'status' => ($hp['status'] ?? '') === 'paid' ? 'paid' : 'pending',
                        'method' => $hp['method'] ?? 'Sin registro',
                        'amount' => max(0, (float) ($hp['amount'] ?? 0)),
                        'paid_at_date' => $hp['paidAtDate'] ?? null,
                        'paid_at_time' => $hp['paidAtTime'] ?? null,
                    ]);
                }
            }
        });

        return $this->backWithToast('Respaldo restaurado correctamente');
    }

    public function loadDemo(): RedirectResponse
    {
        PichangaBootstrapService::seedDemoData();

        return $this->backWithToast('Datos de ejemplo cargados');
    }

    public function clearAll(): RedirectResponse
    {
        PichangaBootstrapService::clearAllData();

        return $this->backWithToast('Datos borrados');
    }

    private function addOneHour(string $hhmm): string
    {
        $parts = explode(':', $hhmm);
        $h = (((int) ($parts[0] ?? 20)) + 1) % 24;
        $m = $parts[1] ?? '00';

        return sprintf('%02d:%s', $h, $m);
    }

    private function backWithToast(string $message): RedirectResponse
    {
        return back()
            ->with('toast', $message)
            ->with('toast_id', (string) microtime(true));
    }
}
