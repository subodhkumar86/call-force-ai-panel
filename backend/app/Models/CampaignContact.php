<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CampaignContact extends Model
{
    public const STATUS_PENDING = 'pending';
    public const STATUS_DIALING = 'dialing';
    public const STATUS_IN_PROGRESS = 'in_progress';
    public const STATUS_ENDED = 'ended';
    public const STATUS_DECLINED = 'declined';
    public const STATUS_UNANSWERED = 'unanswered';
    public const STATUS_FAILED = 'failed';
    public const STATUS_CANCELLED = 'cancelled';

    public const NON_TERMINAL_STATUSES = [
        self::STATUS_PENDING,
        self::STATUS_DIALING,
        self::STATUS_IN_PROGRESS,
    ];

    protected $fillable = [
        'campaign_id',
        'organization_id',
        'phone',
        'name',
        'context',
        'custom_fields',
        'status',
        'attempts',
        'duration_seconds',
        'last_error',
        'dialed_at',
    ];

    protected function casts(): array
    {
        return [
            'custom_fields' => 'array',
            'attempts' => 'integer',
            'duration_seconds' => 'integer',
            'dialed_at' => 'datetime',
        ];
    }

    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class)->withTrashed();
    }
}
