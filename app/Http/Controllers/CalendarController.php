<?php

namespace App\Http\Controllers;

use App\Models\PichangaMatch;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CalendarController extends Controller
{
    public function index(Request $request): Response
    {
        $history = PichangaMatch::query()
            ->where('status', 'completed')
            ->with('players')
            ->orderByDesc('match_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (PichangaMatch $m) => [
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
                    'id' => $p->id,
                    'friendId' => $p->friend_id,
                    'friendName' => $p->friend_name,
                    'status' => $p->status,
                    'method' => $p->method ?? 'Sin registro',
                    'amount' => (float) $p->amount,
                    'paidAtDate' => $p->paid_at_date,
                    'paidAtTime' => $p->paid_at_time,
                ]),
            ]);

        return Inertia::render('Calendar/Index', [
            'history' => $history,
            'initialMonth' => $request->query('month'),
        ]);
    }
}
