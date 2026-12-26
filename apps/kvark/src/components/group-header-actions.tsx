import { Button } from "@tihlde/ui/ui/button";
import {
    Archive,
    ArchiveRestore,
    Clock,
    HandCoins,
    LogOut,
} from "lucide-react";

import { ConfirmDeleteDialog } from "#/components/confirm-delete-dialog";

type GroupWithdrawRequestButtonProps = {
    onWithdraw: () => void;
    isPending?: boolean;
};

export function GroupWithdrawRequestButton({
    onWithdraw,
    isPending,
}: GroupWithdrawRequestButtonProps) {
    return (
        <ConfirmDeleteDialog
            trigger={
                <Button variant="outline" disabled={isPending}>
                    <Clock />
                    Forespørsel sendt
                </Button>
            }
            title="Trekke tilbake forespørselen?"
            description="Du kan sende en ny senere."
            confirmLabel="Trekk tilbake"
            onConfirm={onWithdraw}
            isPending={isPending}
        />
    );
}

type GroupLeaveButtonProps = {
    groupName: string;
    onLeave: () => void;
    isPending?: boolean;
};

export function GroupLeaveButton({
    groupName,
    onLeave,
    isPending,
}: GroupLeaveButtonProps) {
    return (
        <ConfirmDeleteDialog
            trigger={
                <Button variant="outline" disabled={isPending}>
                    <LogOut />
                    Meld deg ut
                </Button>
            }
            title={`Melde deg ut av «${groupName}»?`}
            description="Du kan bli med igjen senere."
            confirmLabel="Meld deg ut"
            onConfirm={onLeave}
            isPending={isPending}
        />
    );
}

type GroupGiveFineButtonProps = {
    onGiveFine: () => void;
};

export function GroupGiveFineButton({ onGiveFine }: GroupGiveFineButtonProps) {
    return (
        <Button onClick={onGiveFine}>
            <HandCoins />
            Gi bot
        </Button>
    );
}

type GroupRestoreButtonProps = {
    onRestore: () => void;
    isPending?: boolean;
};

export function GroupRestoreButton({
    onRestore,
    isPending,
}: GroupRestoreButtonProps) {
    return (
        <Button onClick={onRestore} disabled={isPending}>
            <ArchiveRestore />
            Gjenopprett
        </Button>
    );
}

type GroupArchiveButtonProps = {
    groupName: string;
    onArchive: () => void;
    isPending?: boolean;
};

export function GroupArchiveButton({
    groupName,
    onArchive,
    isPending,
}: GroupArchiveButtonProps) {
    return (
        <ConfirmDeleteDialog
            trigger={
                <Button variant="outline" disabled={isPending}>
                    <Archive />
                    Arkiver
                </Button>
            }
            title={`Arkivere «${groupName}»?`}
            description="Gruppen flyttes til arkiverte grupper og kan ikke endres. Alle medlemmene, også du, flyttes til tidligere medlemmer, og alle bøter i gruppen slettes for godt. Bare en administrator kan gjenopprette gruppen, og da er den tom."
            confirmLabel="Arkiver gruppe"
            confirmationPhrase={`Jeg er helt sikker på at jeg vil arkivere ${groupName}`}
            onConfirm={onArchive}
            isPending={isPending}
        />
    );
}
