import type { ReactNode } from "react";

type DetailPagePartProps = {
    children: ReactNode;
};

export function DetailPage({ children }: DetailPagePartProps) {
    return (
        <article className="container mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:py-10">
            {children}
        </article>
    );
}

export function DetailPageColumns({ children }: DetailPagePartProps) {
    return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:gap-8">
            {children}
        </div>
    );
}

export function DetailPageHeader({ children }: DetailPagePartProps) {
    return (
        <header className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
            {children}
        </header>
    );
}

export function DetailPageSidebar({ children }: DetailPagePartProps) {
    return (
        <aside className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-24 lg:self-start">
            {children}
        </aside>
    );
}

export function DetailPageBody({ children }: DetailPagePartProps) {
    return (
        <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2">
            {children}
        </div>
    );
}
