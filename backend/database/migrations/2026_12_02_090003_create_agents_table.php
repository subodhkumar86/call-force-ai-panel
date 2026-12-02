<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('phone_number', 32)->nullable();
            $table->string('voice', 64)->default('alloy-warm');
            $table->json('languages');
            $table->string('direction', 20)->default('inbound')->index(); // inbound | outbound
            $table->string('call_type', 20)->default('web')->index(); // sip | web
            $table->string('status', 20)->default('active')->index(); // active | inactive
            $table->json('call_transfer_settings')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'status']);
            $table->index(['organization_id', 'direction', 'call_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agents');
    }
};
