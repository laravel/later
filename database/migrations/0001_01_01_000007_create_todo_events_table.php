<?php

use App\Models\Todo;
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
        Schema::create('todo_events', function (Blueprint $table) {
            $table->id();
            $table->foreignIdFor(Todo::class)->constrained()->cascadeOnDelete();
            $table->string('type');
            $table->string('summary');
            $table->timestamp('created_at')->nullable();

            $table->index(['todo_id', 'id']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('todo_events');
    }
};
