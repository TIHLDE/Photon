import { Badge } from "@tihlde/ui/ui/badge";
import { Archive, Crown, Mail } from "lucide-react";
import type { ReactNode } from "react";

import {
    DetailHeader,
    DetailHeaderAvatar,
    DetailHeaderBadges,
    DetailHeaderContent,
    DetailHeaderTitle,
} from "#/components/detail-layout";
import type { Group } from "#/lib/group";

type GroupDetailHeaderProps = {
    group: Group;
    children?: ReactNode;
};

export function GroupDetailHeader({ group, children }: GroupDetailHeaderProps) {
    const isArchived = Boolean(group.archivedAt);

    return (
        <DetailHeader>
            <DetailHeaderAvatar imageUrl={group.logoUrl} name={group.name} />
            <DetailHeaderContent>
                <DetailHeaderTitle>
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl">{group.name}</h1>
                        <a
                            href={`mailto:${group.contactEmail}`}
                            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground md:hidden"
                        >
                            <Mail className="size-3.5" />
                            {group.contactEmail}
                        </a>
                    </div>
                </DetailHeaderTitle>
                <DetailHeaderBadges>
                    <div className="flex flex-col items-start gap-2">
                        {isArchived ? (
                            <Badge variant="outline" className="gap-1.5">
                                <Archive />
                                Arkivert
                            </Badge>
                        ) : null}
                        {group.leader ? (
                            <Badge
                                variant="secondary"
                                className="hidden gap-1.5 md:flex"
                            >
                                <Crown />
                                <span className="font-medium">
                                    {group.leaderTitle ?? "Leder"}
                                </span>
                                <span className="text-muted-foreground">·</span>
                                {group.leader}
                            </Badge>
                        ) : null}
                        {group.contactEmail ? (
                            <Badge
                                variant="secondary"
                                className="hidden gap-1.5 md:flex"
                            >
                                <Mail />
                                {group.contactEmail}
                            </Badge>
                        ) : null}
                    </div>
                </DetailHeaderBadges>
            </DetailHeaderContent>
            {children}
        </DetailHeader>
    );
}
