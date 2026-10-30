import type { ApprovalDecision, PendingApproval } from '@laravel/converse';
import type { ChatRenderProps } from '@laravel/converse-react';
import { useState } from 'react';
import ActionCard from '@/components/later/action-card';
import { Tip, tipForTool } from '@/components/later/tips';

/**
 * The tool calls a paused turn waits on, one card each. The agent only goes on once every one of them has an
 * answer, so each answer is kept here until the last card is answered, then all of them are sent at once.
 */
export default function ApprovalCards({
    approvals,
    streaming,
    onRespond,
}: {
    approvals: PendingApproval[];
    streaming: boolean;
    onRespond: ChatRenderProps['respond'];
}) {
    const [decisions, setDecisions] = useState<
        Record<string, ApprovalDecision>
    >({});

    function decide(id: string, decision: ApprovalDecision): void {
        const next = { ...decisions, [id]: decision };

        if (approvals.every((approval) => next[approval.id])) {
            setDecisions({});
            void onRespond(
                Object.fromEntries(
                    approvals.map((approval) => [
                        approval.id,
                        next[approval.id],
                    ]),
                ),
            );

            return;
        }

        setDecisions(next);
    }

    return approvals.map((approval) => {
        const decision = decisions[approval.id];

        return (
            <ActionCard
                key={approval.id}
                label={
                    decision === undefined
                        ? 'Needs your OK'
                        : decision.action === 'approve'
                          ? 'Approved · answer the rest to go on'
                          : 'Not now · answer the rest to go on'
                }
                primary={{
                    label: 'Approve',
                    onClick: () => decide(approval.id, { action: 'approve' }),
                    disabled: streaming || decision !== undefined,
                }}
                secondary={{
                    label: 'Not now',
                    onClick: () => decide(approval.id, { action: 'reject' }),
                    disabled: streaming || decision !== undefined,
                }}
                extra={
                    tipForTool(approval.tool) && (
                        <Tip
                            id={tipForTool(approval.tool)!}
                            className="min-h-11 px-2"
                        />
                    )
                }
            >
                {approval.reason ?? `${approval.tool} needs your approval.`}
            </ActionCard>
        );
    });
}
