<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('app_settings', function (Blueprint $table) {
            $table->id();
            $table->decimal('default_fee', 8, 1)->default(10.0);
            $table->decimal('default_field_cost', 8, 1)->default(120.0);
            $table->unsignedTinyInteger('reward_goal')->default(6);
            $table->timestamps();
        });

        Schema::create('venues', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->timestamps();
        });

        Schema::create('friends', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('nick')->nullable();
            $table->string('phone')->nullable();
            $table->unsignedInteger('paid_since_reward')->default(0);
            $table->unsignedInteger('total_played')->default(0);
            $table->unsignedInteger('total_paid')->default(0);
            $table->timestamps();
        });

        Schema::create('pichanga_matches', function (Blueprint $table) {
            $table->id();
            $table->string('status', 20)->default('active')->index(); // active | completed
            $table->string('venue')->default('Gras Los Olivos - Cancha 1');
            $table->string('match_date', 10)->index(); // YYYY-MM-DD
            $table->string('start_time', 5)->default('20:00');
            $table->string('end_time', 5)->default('21:00');
            $table->decimal('field_cost', 8, 1)->default(120.0);
            $table->decimal('fee_per_player', 8, 1)->default(10.0);
            $table->decimal('total_collected', 10, 2)->default(0.00);
            $table->string('closed_at_label', 40)->nullable();
            $table->timestamps();
        });

        Schema::create('pichanga_match_players', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pichanga_match_id')->constrained('pichanga_matches')->cascadeOnDelete();
            $table->foreignId('friend_id')->nullable()->constrained('friends')->nullOnDelete();
            $table->string('friend_name');
            $table->string('status', 20)->default('pending'); // pending | paid
            $table->string('method', 30)->nullable(); // Efectivo | Yape/Plin | Sin registro
            $table->decimal('amount', 8, 2)->default(0.00);
            $table->string('paid_at_date', 20)->nullable();
            $table->string('paid_at_time', 10)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pichanga_match_players');
        Schema::dropIfExists('pichanga_matches');
        Schema::dropIfExists('friends');
        Schema::dropIfExists('venues');
        Schema::dropIfExists('app_settings');
    }
};
