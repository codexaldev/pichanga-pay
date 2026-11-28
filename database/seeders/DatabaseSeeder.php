<?php

namespace Database\Seeders;

use App\Services\PichangaBootstrapService;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        PichangaBootstrapService::seedDemoData();
    }
}
