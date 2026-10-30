<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('connected_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(User::class)->constrained()->cascadeOnDelete();
            $table->string('platform');
            $table->string('platform_user_id');
            $table->string('name')->nullable();
            $table->string('direct_message_channel')->nullable();
            $table->timestamps();

            $table->unique(['platform', 'platform_user_id']);
            $table->index(['user_id', 'platform']);
            $table->index(['platform', 'direct_message_channel']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('connected_accounts');
    }
};
