import { Avatar, AvatarFallback, AvatarImage } from "@tihlde/ui/ui/avatar";
import { Button } from "@tihlde/ui/ui/button";
import { Card } from "@tihlde/ui/ui/card";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@tihlde/ui/ui/collapsible";
import { Empty, EmptyDescription, EmptyTitle } from "@tihlde/ui/ui/empty";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@tihlde/ui/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@tihlde/ui/ui/tabs";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { GroupFineAccordion } from "#/components/group-fine-accordion";
import { GroupFineStatCard } from "#/components/group-fine-stat-card";
import {
    GroupFinesContext,
    useGroupFines,
    type GroupFinesState,
} from "#/components/group-fines-context";
import { MarkdownView } from "@tihlde/ui/complex/markdown";
import { richRegistry } from "#/components/markdown/directives/presets";
import type { Fine, FineStatistics, FineStatus, FineUser } from "#/lib/group";
import { cn, initials } from "#/lib/utils";

import { avatarImageUrl } from "#/lib/assets";

export type FineGrouping = "alle" | "per-medlem";
export type FineStatusFilter = FineStatus | "alle";

const STATUS_OPTIONS: Array<{ value: FineStatusFilter; label: string }> = [
    { value: "alle", label: "Alle bøter" },
    { value: "pending", label: "Ikke godkjent" },
    { value: "approved", label: "Godkjent, ikke betalt" },
    { value: "paid", label: "Betalt" },
    { value: "rejected", label: "Avvist" },
];

/** «Per medlem» summerer bare aktive bøter, ikke betalte og avviste. */
function statusLabel(
    option: { value: FineStatusFilter; label: string },
    grouping: FineGrouping,
): string {
    if (option.value === "alle" && grouping === "per-medlem") {
        return "Aktive bøter";
    }
    return option.label;
}

function perMember(value: number, memberCount: number): string {
    if (memberCount <= 0) return "0.0";
    return (value / memberCount).toFixed(1);
}

export function GroupFinesTab({
    children,
    ...state
}: GroupFinesState & { children: ReactNode }) {
    return (
        <GroupFinesContext value={state}>
            <div className="flex flex-col gap-6">{children}</div>
        </GroupFinesContext>
    );
}

export function GroupFinesTabHeader() {
    const { ownFinesOnly } = useGroupFines();

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl">
                    {ownFinesOnly ? "Mine bøter" : "Bøter"}
                </h2>
            </div>
            {ownFinesOnly && (
                <p className="text-sm text-muted-foreground">
                    Du er ikke lenger medlem av gruppen. Her står bøtene du fikk
                    og ga mens du var med.
                </p>
            )}
        </>
    );
}

type GroupFinesTabRulesProps = {
    finesInfo?: string;
};

export function GroupFinesTabRules({ finesInfo }: GroupFinesTabRulesProps) {
    const { ownFinesOnly } = useGroupFines();
    const [rulesOpen, setRulesOpen] = useState(false);

    if (!finesInfo || ownFinesOnly) return null;

    return (
        <Card size="sm" className="p-4">
            <Collapsible open={rulesOpen} onOpenChange={setRulesOpen}>
                <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between gap-3 text-left">
                    <span className="font-semibold">Botregler</span>
                    <ChevronDown
                        className={cn(
                            "size-4 shrink-0 transition-transform",
                            rulesOpen && "rotate-180",
                        )}
                    />
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-3">
                    <MarkdownView registry={richRegistry} source={finesInfo} />
                </CollapsibleContent>
            </Collapsible>
        </Card>
    );
}

type GroupFinesTabStatisticsProps = {
    statistics?: FineStatistics;
    memberCount: number;
};

/** Summene gjelder hele gruppa, uavhengig av filteret. */
export function GroupFinesTabStatistics({
    statistics,
    memberCount,
}: GroupFinesTabStatisticsProps) {
    const { ownFinesOnly } = useGroupFines();
    const notApproved = statistics?.notApproved ?? 0;
    const approvedNotPaid = statistics?.approvedNotPaid ?? 0;
    const paid = statistics?.paid ?? 0;

    if (ownFinesOnly) return null;

    return (
        <div className="grid gap-4 md:grid-cols-3">
            <GroupFineStatCard
                label="Ikke godkjent"
                value={notApproved}
                perMember={perMember(notApproved, memberCount)}
            />
            <GroupFineStatCard
                label="Godkjent, ikke betalt"
                value={approvedNotPaid}
                perMember={perMember(approvedNotPaid, memberCount)}
            />
            <GroupFineStatCard
                label="Betalt"
                value={paid}
                perMember={perMember(paid, memberCount)}
            />
        </div>
    );
}

export function GroupFinesTabContent({ children }: { children: ReactNode }) {
    return <div className="flex flex-col gap-3">{children}</div>;
}

type GroupFinesTabFiltersProps = {
    grouping: FineGrouping;
    onGroupingChange: (grouping: FineGrouping) => void;
    status: FineStatusFilter;
    onStatusChange: (status: FineStatusFilter) => void;
};

export function GroupFinesTabFilters({
    grouping,
    onGroupingChange,
    status,
    onStatusChange,
}: GroupFinesTabFiltersProps) {
    const { ownFinesOnly } = useGroupFines();

    return (
        <Tabs
            value={grouping}
            onValueChange={(v) => onGroupingChange(v as FineGrouping)}
        >
            <div className="flex flex-wrap items-center gap-3">
                {!ownFinesOnly && (
                    <TabsList>
                        <TabsTrigger value="alle">Alle bøter</TabsTrigger>
                        <TabsTrigger value="per-medlem">Per medlem</TabsTrigger>
                    </TabsList>
                )}
                <div className="ml-auto flex flex-wrap items-center gap-2">
                    <Select
                        value={status}
                        onValueChange={(v) =>
                            onStatusChange(v as FineStatusFilter)
                        }
                    >
                        <SelectTrigger className="w-56">
                            <SelectValue>
                                {(value) => {
                                    const option = STATUS_OPTIONS.find(
                                        (o) => o.value === value,
                                    );
                                    return option
                                        ? statusLabel(option, grouping)
                                        : null;
                                }}
                            </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            {STATUS_OPTIONS.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    value={option.value}
                                >
                                    {statusLabel(option, grouping)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </Tabs>
    );
}

type GroupFinesTabSelectedUserProps = {
    name?: string;
    onClear: () => void;
};

export function GroupFinesTabSelectedUser({
    name,
    onClear,
}: GroupFinesTabSelectedUserProps) {
    return (
        <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
                Viser bøter for {name ?? "medlem"}
            </span>
            <Button size="sm" variant="ghost" onClick={onClear}>
                <X />
                Vis alle
            </Button>
        </div>
    );
}

type LoadMoreProps = {
    hasMore: boolean;
    isLoadingMore: boolean;
    onLoadMore: () => void;
};

function LoadMore({ hasMore, isLoadingMore, onLoadMore }: LoadMoreProps) {
    if (!hasMore) return null;
    return (
        <Button
            variant="outline"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="self-center"
        >
            {isLoadingMore ? "Laster …" : "Last inn mer"}
        </Button>
    );
}

type GroupFinesTabListProps = LoadMoreProps & {
    fines: Fine[];
};

export function GroupFinesTabList({
    fines,
    ...loadMore
}: GroupFinesTabListProps) {
    if (fines.length === 0) {
        return (
            <Empty>
                <EmptyTitle>Fant ingen bøter</EmptyTitle>
                <EmptyDescription>
                    Du finner kanskje bøter med en annen filtrering.
                </EmptyDescription>
            </Empty>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <GroupFineAccordion fines={fines} />
            <LoadMore {...loadMore} />
        </div>
    );
}

type GroupFinesTabUserListProps = LoadMoreProps & {
    users: FineUser[];
    onSelectUser: (userId: string) => void;
    onSettleAllForUser: (userId: string, status: "approved" | "paid") => void;
};

export function GroupFinesTabUserList({
    users,
    onSelectUser,
    onSettleAllForUser,
    ...loadMore
}: GroupFinesTabUserListProps) {
    const { canManage } = useGroupFines();

    if (users.length === 0) {
        return (
            <Empty>
                <EmptyTitle>Ingen medlemmer</EmptyTitle>
                <EmptyDescription>
                    Gruppen har ingen medlemmer å vise bøter for.
                </EmptyDescription>
            </Empty>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
                {users.map((user) => (
                    <li key={user.id}>
                        <Card
                            size="sm"
                            className="flex-row flex-wrap items-center gap-3 px-3 py-2"
                        >
                            <Avatar className="size-10">
                                {user.image ? (
                                    <AvatarImage
                                        src={avatarImageUrl(user.image)}
                                        alt={user.name}
                                    />
                                ) : null}
                                <AvatarFallback>
                                    {initials(user.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate font-medium">
                                    {user.name}
                                </span>
                                <span className="truncate text-sm text-muted-foreground">
                                    {user.finesAmount} bøter fordelt på{" "}
                                    {user.finesCount}{" "}
                                    {user.finesCount === 1
                                        ? "hendelse"
                                        : "hendelser"}
                                </span>
                            </div>
                            {canManage && user.finesCount > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            onSettleAllForUser(
                                                user.id,
                                                "approved",
                                            )
                                        }
                                    >
                                        Godkjenn alle
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            onSettleAllForUser(user.id, "paid")
                                        }
                                    >
                                        Betal alle
                                    </Button>
                                </div>
                            ) : null}
                            <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Vis bøtene til ${user.name}`}
                                onClick={() => onSelectUser(user.id)}
                            >
                                <ChevronRight />
                            </Button>
                        </Card>
                    </li>
                ))}
            </ul>
            <LoadMore {...loadMore} />
        </div>
    );
}
