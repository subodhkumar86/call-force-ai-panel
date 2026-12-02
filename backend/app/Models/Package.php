<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Package extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'description',
        'price_cents',
        'credits',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'price_cents' => 'integer',
            'credits' => 'integer',
        ];
    }

    public function purchases(): HasMany
    {
        return $this->hasMany(PackagePurchase::class);
    }
}
