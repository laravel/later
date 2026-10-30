export default function Heading({
    title,
    description,
    variant = 'default',
}: {
    title: string;
    description?: string;
    variant?: 'default' | 'small';
}) {
    return (
        <header
            className={variant === 'small' ? 'space-y-2' : 'mb-8 space-y-2'}
        >
            <h2
                className={
                    variant === 'small'
                        ? 'font-serif text-[28px] leading-tight'
                        : 'font-serif text-5xl leading-tight'
                }
            >
                {title}
            </h2>
            {description && (
                <p className="text-[15px] leading-relaxed text-soft">
                    {description}
                </p>
            )}
        </header>
    );
}
