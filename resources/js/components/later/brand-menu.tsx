import { Link } from '@inertiajs/react';
import { Copy, Download, Package, Palette } from 'lucide-react';
import { useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { toast } from 'sonner';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useClipboard } from '@/hooks/use-clipboard';
import { designSystem } from '@/routes';

/**
 * Every downloadable brand asset, served from public/brand.
 */
export const brandAssets = {
    wordmarkSvg: '/brand/later-wordmark.svg',
    wordmarkPng: '/brand/later-wordmark.png',
    wordmarkInkSvg: '/brand/later-wordmark-ink.svg',
    wordmarkInkPng: '/brand/later-wordmark-ink.png',
    markSvg: '/brand/later-mark.svg',
    markPng: '/brand/later-mark.png',
    kit: '/brand/later-brand-kit.zip',
} as const;

type Position = { x: number; y: number };

/**
 * Reads an SVG once and keeps the promise, so copying stays inside the click.
 */
const svgCache = new Map<string, Promise<string>>();

function loadSvg(path: string): Promise<string> {
    if (!svgCache.has(path)) {
        svgCache.set(
            path,
            fetch(path)
                .then((response) => response.text())
                .catch((error: unknown) => {
                    svgCache.delete(path);

                    throw error;
                }),
        );
    }

    return svgCache.get(path)!;
}

/**
 * Wraps the logo: a right click opens the brand assets instead of the browser menu.
 */
export default function BrandMenu({ children }: { children: ReactNode }) {
    const [position, setPosition] = useState<Position | null>(null);
    const [, copy] = useClipboard();

    const openAt = (event: MouseEvent<HTMLSpanElement>) => {
        event.preventDefault();

        void loadSvg(brandAssets.wordmarkSvg);
        void loadSvg(brandAssets.markSvg);

        // The context menu key fires without a pointer: open under the logo.
        if (event.clientX === 0 && event.clientY === 0) {
            const rect = event.currentTarget.getBoundingClientRect();

            setPosition({ x: rect.left, y: rect.bottom });

            return;
        }

        setPosition({ x: event.clientX, y: event.clientY });
    };

    const copySvg = async (path: string, label: string) => {
        const copied = await loadSvg(path)
            .then(copy)
            .catch(() => false);

        if (copied) {
            toast.success(`${label} copied as SVG`);
        } else {
            toast.error(`Could not copy the ${label.toLowerCase()}`);
        }
    };

    return (
        <>
            <span onContextMenu={openAt} className="contents">
                {children}
            </span>

            <DropdownMenu
                open={position !== null}
                onOpenChange={(open) => !open && setPosition(null)}
                modal={false}
            >
                <DropdownMenuTrigger asChild>
                    <span
                        aria-hidden
                        className="pointer-events-none fixed size-0"
                        style={{ left: position?.x, top: position?.y }}
                    />
                </DropdownMenuTrigger>

                <DropdownMenuContent
                    align="start"
                    sideOffset={6}
                    className="w-60"
                >
                    <DropdownMenuLabel className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                        Brand assets
                    </DropdownMenuLabel>
                    <DropdownMenuGroup>
                        <DropdownMenuItem
                            onSelect={() =>
                                void copySvg(brandAssets.wordmarkSvg, 'Logo')
                            }
                        >
                            <Copy />
                            Copy logo as SVG
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() =>
                                void copySvg(brandAssets.markSvg, 'Mark')
                            }
                        >
                            <Copy />
                            Copy mark as SVG
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                        <DropdownMenuItem asChild>
                            <a href={brandAssets.wordmarkSvg} download>
                                <Download />
                                Download logo
                                <span className="ml-auto text-[11px] font-medium text-muted-foreground">
                                    SVG
                                </span>
                            </a>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <a href={brandAssets.wordmarkPng} download>
                                <Download />
                                Download logo
                                <span className="ml-auto text-[11px] font-medium text-muted-foreground">
                                    PNG
                                </span>
                            </a>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <a href={brandAssets.markPng} download>
                                <Download />
                                Download mark
                                <span className="ml-auto text-[11px] font-medium text-muted-foreground">
                                    PNG
                                </span>
                            </a>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <a href={brandAssets.kit} download>
                                <Package />
                                Download brand kit
                                <span className="ml-auto text-[11px] font-medium text-muted-foreground">
                                    ZIP
                                </span>
                            </a>
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                        <Link href={`${designSystem.url()}#brand`}>
                            <Palette />
                            Brand guidelines
                        </Link>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    );
}
