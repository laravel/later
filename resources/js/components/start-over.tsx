import { Form } from '@inertiajs/react';
import StartOverController from '@/actions/App/Http/Controllers/Settings/StartOverController';
import { SettingsRow } from '@/components/settings-section';
import { Button } from '@/components/ui/button';

export default function StartOver() {
    return (
        <SettingsRow
            label="Start over"
            description="Delete your account and sign in again with GitHub, as a new account. Only nunomaduro sees this."
        >
            <Form
                {...StartOverController.store.form()}
                className="flex sm:justify-end"
            >
                {({ processing }) => (
                    <Button
                        variant="outline"
                        disabled={processing}
                        data-test="start-over-button"
                    >
                        Start over
                    </Button>
                )}
            </Form>
        </SettingsRow>
    );
}
