<?php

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
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name')->nullable();
            $table->unsignedBigInteger('github_id')->unique();
            $table->string('avatar')->nullable();
            $table->string('timezone')->default('UTC');
            $table->json('deliver_to')->nullable();
            $table->time('digest_at')->nullable();
            $table->date('digest_sent_on')->nullable();
            $table->timestamp('tips_hidden_at')->nullable();
            $table->unsignedTinyInteger('tips_tour_step')->default(0);
            $table->timestamp('welcomed_at')->nullable();
            $table->timestamp('channels_introduced_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('users');
        Schema::dropIfExists('sessions');
    }
};
