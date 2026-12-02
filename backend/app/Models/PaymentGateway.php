<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PaymentGateway extends Model
{
    protected $fillable = [
        'provider',
        'is_active',
        'mode',
        'publishable_key',
        'secret_key',
        'webhook_secret',
    ];

    protected $hidden = [
        'publishable_key',
        'secret_key',
        'webhook_secret',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'publishable_key' => 'encrypted',
            'secret_key' => 'encrypted',
            'webhook_secret' => 'encrypted',
        ];
    }

    public static function maskKey(?string $value): ?string
    {
        if (! $value) {
            return null;
        }
        $len = strlen($value);
        if ($len <= 8) {
            return str_repeat('•', $len);
        }

        return substr($value, 0, 7).'••••••••••••'.substr($value, -4);
    }
}
