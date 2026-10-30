<?php

namespace App\Http\Requests\Settings;

use App\Enums\Platform;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DeliveryUpdateRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'deliver_to' => ['nullable', 'array'],
            'deliver_to.*' => [
                'distinct',
                Rule::enum(Platform::class)->only(Platform::deliverable()),
                Rule::exists('connected_accounts', 'platform')->where('user_id', $this->user()->id),
            ],
            'digest_at' => ['nullable', 'date_format:H:i'],
        ];
    }

    /**
     * Get custom messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'deliver_to.*.exists' => __('Connect this account first: send the bot a direct message.'),
        ];
    }
}
