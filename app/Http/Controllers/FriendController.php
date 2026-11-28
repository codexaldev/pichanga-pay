<?php

namespace App\Http\Controllers;

use App\Models\Friend;
use App\Models\PichangaMatch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FriendController extends Controller
{
    public function index(): Response
    {
        $friends = Friend::query()
            ->orderByDesc('paid_since_reward')
            ->orderBy('name')
            ->get()
            ->map(fn (Friend $f) => [
                'id' => $f->id,
                'name' => $f->name,
                'nick' => $f->nick ?? '',
                'phone' => $f->phone ?? '',
                'paidSinceReward' => (int) $f->paid_since_reward,
                'totalPlayed' => (int) $f->total_played,
                'totalPaid' => (int) $f->total_paid,
            ]);

        return Inertia::render('Friends/Index', [
            'friends' => $friends,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'nick' => ['nullable', 'string', 'max:80'],
            'phone' => ['nullable', 'string', 'max:40'],
            'paidSinceReward' => ['nullable', 'integer', 'min:0', 'max:999'],
        ]);

        $name = trim($data['name']);
        $progress = max(0, (int) ($data['paidSinceReward'] ?? 0));

        Friend::query()->create([
            'name' => $name,
            'nick' => trim((string) ($data['nick'] ?? '')),
            'phone' => trim((string) ($data['phone'] ?? '')),
            'paid_since_reward' => $progress,
            'total_played' => $progress,
            'total_paid' => $progress,
        ]);

        return back()
            ->with('toast', "{$name} agregado al grupo")
            ->with('toast_id', (string) microtime(true));
    }

    public function update(Request $request, Friend $friend): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'nick' => ['nullable', 'string', 'max:80'],
            'phone' => ['nullable', 'string', 'max:40'],
            'paidSinceReward' => ['nullable', 'integer', 'min:0', 'max:999'],
        ]);

        $name = trim($data['name']);

        $friend->update([
            'name' => $name,
            'nick' => trim((string) ($data['nick'] ?? '')),
            'phone' => trim((string) ($data['phone'] ?? '')),
            'paid_since_reward' => max(0, (int) ($data['paidSinceReward'] ?? 0)),
        ]);

        $activeMatch = PichangaMatch::query()->where('status', 'active')->latest('id')->first();
        if ($activeMatch) {
            $activeMatch->players()
                ->where('friend_id', $friend->id)
                ->update(['friend_name' => $name]);
        }

        return back()
            ->with('toast', "Actualizado: {$name}")
            ->with('toast_id', (string) microtime(true));
    }

    public function destroy(Friend $friend): RedirectResponse
    {
        $name = $friend->name;

        $activeMatch = PichangaMatch::query()->where('status', 'active')->latest('id')->first();
        if ($activeMatch) {
            $activeMatch->players()->where('friend_id', $friend->id)->delete();
        }

        $friend->delete();

        return back()
            ->with('toast', "Eliminado: {$name}")
            ->with('toast_id', (string) microtime(true));
    }
}
