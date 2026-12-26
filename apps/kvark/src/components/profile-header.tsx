import { Badge } from "@tihlde/ui/ui/badge";
import { GraduationCap, Mail } from "lucide-react";
import type { ReactNode } from "react";

import {
    DetailHeader,
    DetailHeaderActions,
    DetailHeaderAvatar,
    DetailHeaderBadges,
    DetailHeaderContent,
    DetailHeaderTitle,
} from "#/components/detail-layout";
import { GithubIcon, LinkedinIcon } from "#/components/icons/brands";

export type ProfileLink = {
    kind: "github" | "linkedin";
    label: string;
    url?: string;
};

export type ProfileHeaderUser = {
    name: string;
    /** Bare satt på egen profil — e-post er ikke en del av den offentlige profilen. */
    email?: string;
    programme?: string;
    avatarUrl?: string;
    links: ProfileLink[];
};

type ProfileHeaderProps = {
    user: ProfileHeaderUser;
    actions?: ReactNode;
};

export function ProfileHeader({ user, actions }: ProfileHeaderProps) {
    return (
        <DetailHeader>
            <DetailHeaderAvatar imageUrl={user.avatarUrl} name={user.name} />
            <DetailHeaderContent>
                <DetailHeaderTitle>
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl">{user.name}</h1>
                        {user.programme ? (
                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <GraduationCap className="size-3.5 shrink-0" />
                                {user.programme}
                            </p>
                        ) : null}
                        {user.email ? (
                            <a
                                href={`mailto:${user.email}`}
                                className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground"
                            >
                                <Mail className="size-3.5 shrink-0" />
                                {user.email}
                            </a>
                        ) : null}
                    </div>
                </DetailHeaderTitle>
                <DetailHeaderBadges>
                    {user.links.map((link) => (
                        <Badge
                            key={link.kind}
                            variant="outline"
                            className="gap-1.5"
                            render={
                                link.url ? (
                                    <a
                                        href={link.url}
                                        target="_blank"
                                        rel="noreferrer noopener"
                                    />
                                ) : undefined
                            }
                        >
                            {link.kind === "github" ? (
                                <GithubIcon />
                            ) : (
                                <LinkedinIcon />
                            )}
                            {link.label}
                        </Badge>
                    ))}
                </DetailHeaderBadges>
            </DetailHeaderContent>
            {actions ? (
                <DetailHeaderActions>{actions}</DetailHeaderActions>
            ) : null}
        </DetailHeader>
    );
}
