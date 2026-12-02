<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('campaigns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('agent_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('outbound_number', 32);
            $table->string('status', 20)->default('pending')->index(); // pending, running, paused, stopped, completed
            $table->unsignedInteger('total_contacts')->default(0);
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index(['organization_id', 'status']);
            $table->index(['agent_id', 'status']);
        });

        Schema::create('campaign_contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('campaign_id')->constrained()->cascadeOnDelete();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->string('phone', 24);
            $table->string('name')->nullable();
            $table->text('context')->nullable();
            $table->json('custom_fields')->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->string('last_error')->nullable();
            $table->timestamp('dialed_at')->nullable();
            $table->timestamps();

            $table->index(['campaign_id', 'status']);
            $table->index(['organization_id', 'phone', 'status']);
            $table->unique(['campaign_id', 'phone']);
        });

        Schema::create('call_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained()->cascadeOnDelete();
            $table->foreignId('agent_id')->constrained()->cascadeOnDelete();
            $table->foreignId('campaign_id')->nullable()->constrained()->nullOnDelete();
            $table->string('call_sid', 64)->unique();
            $table->string('direction', 20)->default('inbound');
            $table->string('call_type', 20)->default('web');
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->decimal('cost', 10, 4);
            $table->decimal('revenue', 10, 4);
            $table->decimal('profit', 10, 4)->index();
            $table->string('status', 20)->default('completed')->index();
            $table->timestamp('called_at')->index();
            $table->timestamps();

            $table->index(['organization_id', 'called_at']);
            $table->index(['agent_id', 'called_at']);
            $table->index(['organization_id', 'profit']);
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 100)->index();
            $table->string('auditable_type', 100)->nullable();
            $table->unsignedBigInteger('auditable_id')->nullable();
            $table->json('metadata')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('call_transactions');
        Schema::dropIfExists('campaign_contacts');
        Schema::dropIfExists('campaigns');
    }
};
