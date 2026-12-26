import { Button } from "@tihlde/ui/ui/button";
import {
    Card,
    CardAction,
    CardContent,
    CardHeader,
    CardTitle,
} from "@tihlde/ui/ui/card";
import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@tihlde/ui/ui/drawer";
import { FilterX, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";

import { FilterPillRow, type FilterPill } from "#/components/filter-pill-row";

type FilterShellPartProps = {
    children: ReactNode;
};

export function FilterShell({ children }: FilterShellPartProps) {
    return (
        <div className="flex flex-wrap gap-x-2 gap-y-3 md:flex-col md:flex-nowrap">
            {children}
        </div>
    );
}

export function FilterShellSearch({ children }: FilterShellPartProps) {
    return <div className="min-w-0 flex-1 md:flex-none">{children}</div>;
}

type FilterShellFieldsProps = {
    pills: FilterPill[];
    onClearAll: () => void;
    children: ReactNode;
};

export function FilterShellFields({
    pills,
    onClearAll,
    children,
}: FilterShellFieldsProps) {
    return (
        <>
            <div className="contents md:hidden">
                <Drawer>
                    <DrawerTrigger asChild>
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label="Filter"
                        >
                            <SlidersHorizontal />
                        </Button>
                    </DrawerTrigger>
                    <DrawerContent>
                        <DrawerHeader>
                            <DrawerTitle>Filter</DrawerTitle>
                        </DrawerHeader>
                        <div className="flex flex-col gap-4 px-4 pb-6">
                            {children}
                            {/* Filters apply as they change; this only closes the drawer. */}
                            <DrawerClose asChild>
                                <Button>Ferdig</Button>
                            </DrawerClose>
                        </div>
                    </DrawerContent>
                </Drawer>
                {pills.length > 0 ? (
                    <div className="w-full">
                        <FilterPillRow pills={pills} onClearAll={onClearAll} />
                    </div>
                ) : null}
            </div>

            <div className="hidden md:block">
                <Card>
                    <CardHeader className="min-h-6">
                        <CardTitle>Filter</CardTitle>
                        {pills.length > 0 && (
                            <CardAction>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Fjern alle filtre"
                                    onClick={onClearAll}
                                >
                                    <FilterX />
                                </Button>
                            </CardAction>
                        )}
                    </CardHeader>
                    <CardContent className="flex flex-col gap-4">
                        {children}
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
