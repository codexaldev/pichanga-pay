<?php

namespace Tests\Feature;

use App\Models\Friend;
use App\Models\PichangaMatch;
use App\Services\PichangaBootstrapService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PichangaPayTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        PichangaBootstrapService::seedDemoData();
    }

    public function test_all_inertia_pages_render_successfully(): void
    {
        $this->get('/')->assertOk()->assertSee('Match\/Index', false);
        $this->get('/amigos')->assertOk()->assertSee('Friends\/Index', false);
        $this->get('/calendario')->assertOk()->assertSee('Calendar\/Index', false);
        $this->get('/ajustes')->assertOk()->assertSee('Settings\/Index', false);
    }

    public function test_divide_cost_always_rounds_up_to_nearest_tenth(): void
    {
        // Agregar 8 amigos más al partido activo (ya tiene 4 => total 12)
        for ($i = 1; $i <= 8; $i++) {
            $friend = Friend::query()->create([
                'name' => "Jugador Extra {$i}",
                'nick' => '',
                'phone' => '',
                'paid_since_reward' => 0,
                'total_played' => 0,
                'total_paid' => 0,
            ]);
            $this->post("/match/players/{$friend->id}/toggle")->assertRedirect();
        }

        $active = PichangaMatch::active();
        $this->assertSame(12, $active->players()->count());

        // 70 / 12 = 5.8333... -> debe redondear SIEMPRE hacia arriba a 5.9 (nunca 5.8)
        $this->post('/match/divide', ['fieldCost' => 70])->assertRedirect();

        $active->refresh();
        $this->assertEquals(5.9, $active->fee_per_player);
        $this->assertEquals(70.8, round($active->players()->sum('amount'), 2));
    }

    public function test_payment_and_finish_match_updates_sqlite_and_calendar(): void
    {
        $active = PichangaMatch::active()->load('players');
        $firstFriendId = $active->players->first()->friend_id;
        $friendBefore = Friend::query()->findOrFail($firstFriendId);
        $playedBefore = $friendBefore->total_played;
        $paidBefore = $friendBefore->total_paid;

        // Marcar pago en Yape/Plin
        $this->post("/match/players/{$firstFriendId}/pay", ['method' => 'Yape/Plin'])
            ->assertRedirect();

        $this->assertDatabaseHas('pichanga_match_players', [
            'pichanga_match_id' => $active->id,
            'friend_id' => $firstFriendId,
            'status' => 'paid',
            'method' => 'Yape/Plin',
        ]);

        // Cerrar partido
        $this->post('/match/finish')->assertRedirect();

        $friendAfter = Friend::query()->findOrFail($firstFriendId);
        $this->assertSame($playedBefore + 1, $friendAfter->total_played);
        $this->assertSame($paidBefore + 1, $friendAfter->total_paid);

        // El partido anterior ahora está en historial (completed) y existe uno nuevo activo vacío
        $this->assertSame('completed', $active->fresh()->status);
        $newActive = PichangaMatch::active();
        $this->assertNotSame($active->id, $newActive->id);
        $this->assertSame(0, $newActive->players()->count());
    }

    public function test_friend_crud_and_settings_persist_in_sqlite(): void
    {
        $this->post('/friends', [
            'name' => 'Renzo Paredes',
            'nick' => 'El Tigre',
            'phone' => '999888777',
            'paidSinceReward' => 2,
        ])->assertRedirect();

        $friend = Friend::query()->where('name', 'Renzo Paredes')->firstOrFail();
        $this->assertSame(2, $friend->total_played);

        $this->put("/friends/{$friend->id}", [
            'name' => 'Renzo Paredes Editado',
            'nick' => 'Tigre',
            'phone' => '999888777',
            'paidSinceReward' => 4,
        ])->assertRedirect();

        $this->assertDatabaseHas('friends', [
            'id' => $friend->id,
            'name' => 'Renzo Paredes Editado',
            'paid_since_reward' => 4,
        ]);

        $this->delete("/friends/{$friend->id}")->assertRedirect();
        $this->assertDatabaseMissing('friends', ['id' => $friend->id]);

        $this->put('/settings', [
            'defaultFee' => 12.5,
            'defaultFieldCost' => 150,
            'rewardGoal' => 6,
        ])->assertRedirect();

        $this->assertDatabaseHas('app_settings', [
            'default_fee' => 12.5,
            'default_field_cost' => 150.0,
            'reward_goal' => 6,
        ]);
    }

    public function test_export_backup_returns_valid_json(): void
    {
        $response = $this->get('/settings/export');
        $response->assertOk();
        $data = json_decode($response->streamedContent(), true);
        $this->assertIsArray($data);
        $this->assertArrayHasKey('friends', $data);
        $this->assertArrayHasKey('currentMatch', $data);
        $this->assertArrayHasKey('history', $data);
    }
}
