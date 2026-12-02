<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('organizations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('email')->index();
            $table->string('status', 20)->default('active')->index();
            $table->decimal('wallet_balance', 12, 4)->default(0);
            $table->unsignedSmallInteger('max_concurrent_calls')->default(3);
            $table->boolean('sms_enabled')->default(false)->index();
            $table->boolean('call_transfer_enabled')->default(false)->index();
            $table->boolean('caller_memory_enabled')->default(false)->index();
            $table->timestamps();
            $table->softDeletes()->index();

            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('organizations');
    }
};
