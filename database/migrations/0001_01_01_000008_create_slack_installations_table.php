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
        Schema::create('slack_installations', function (Blueprint $table) {
            $table->id();
            $table->string('team_id')->unique();
            $table->string('team_name')->nullable();
            $table->string('bot_user_id');
            $table->text('bot_token');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('slack_installations');
    }
};
