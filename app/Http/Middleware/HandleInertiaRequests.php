<?php

namespace App\Http\Middleware;

use App\Models\AppSetting;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $settings = AppSetting::current();

        return [
            ...parent::share($request),
            'flash' => [
                'toast' => fn () => $request->session()->get('toast'),
                'toastId' => fn () => $request->session()->get('toast_id'),
            ],
            'settings' => [
                'defaultFee' => (float) $settings->default_fee,
                'defaultFieldCost' => (float) $settings->default_field_cost,
                'rewardGoal' => (int) $settings->reward_goal,
            ],
        ];
    }
}
