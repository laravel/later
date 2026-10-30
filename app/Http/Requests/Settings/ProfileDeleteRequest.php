<?php

namespace App\Http\Requests\Settings;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProfileDeleteRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'confirmation' => ['required', 'string', Rule::in([$this->expectedConfirmation()])],
        ];
    }

    /**
     * Get what the user types to confirm: their name, or "delete" when they have none.
     */
    public function expectedConfirmation(): string
    {
        return filled($this->user()->name) ? $this->user()->name : 'delete';
    }

    /**
     * Get custom messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'confirmation.in' => __('Type :confirmation to confirm.', ['confirmation' => $this->expectedConfirmation()]),
        ];
    }
}
