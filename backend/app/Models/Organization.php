<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Organization extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'email',
        'status',
        'wallet_balance',
        'max_concurrent_calls',
        'sms_enabled',
        'call_transfer_enabled',
        'caller_memory_enabled',
    ];

    protected function casts(): array
    {
        return [
            'wallet_balance' => 'decimal:4',
            'max_concurrent_calls' => 'integer',
            'sms_enabled' => 'boolean',
            'call_transfer_enabled' => 'boolean',
            'caller_memory_enabled' => 'boolean',
        ];
    }

    public function agents(): HasMany
    {
        return $this->hasMany(Agent::class);
    }

    public function packagePurchases(): HasMany
    {
        return $this->hasMany(PackagePurchase::class);
    }

    public function callTransactions(): HasMany
    {
        return $this->hasMany(CallTransaction::class);
    }

    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class);
    }
}
