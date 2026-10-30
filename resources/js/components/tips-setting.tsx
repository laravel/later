import { Form } from '@inertiajs/react';
import TipsController from '@/actions/App/Http/Controllers/Settings/TipsController';
import { SettingsRow } from '@/components/settings-section';
import { Button } from '@/components/ui/button';

/**
 * Show or hide the question marks in your day that explain how Later is built.
 */
export default function TipsSetting({ isHidden }: { isHidden: boolean }) {
    return (
        <SettingsRow
            label="Tips"
            description={
                isHidden
                    ? 'Tips are hidden. Show them again to see how each part of your day uses Converse and the AI SDK.'
                    : 'Hover any amber question mark in your day to see how that part is built, with its code.'
            }
        >
            <div className="flex sm:justify-end">
                <Form
                    {...(isHidden
                        ? TipsController.store.form()
                        : TipsController.destroy.form())}
                    options={{ preserveScroll: true }}
                >
                    {({ processing }) => (
                        <Button variant="outline" disabled={processing}>
                            {isHidden ? 'Show tips again' : 'Hide tips'}
                        </Button>
                    )}
                </Form>
            </div>
        </SettingsRow>
    );
}
