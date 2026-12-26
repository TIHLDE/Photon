import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@tihlde/ui/ui/alert-dialog";
import { Button } from "@tihlde/ui/ui/button";
import { UserPlus } from "lucide-react";

type GroupSelfJoinButtonProps = {
    groupName: string;
    leaderCount: number;
    /** Uten leder går beskjeden til gruppas e-post, om den har en. */
    hasContactEmail: boolean;
    onJoin: () => void;
    isPending?: boolean;
};

export function GroupSelfJoinButton({
    groupName,
    leaderCount,
    hasContactEmail,
    onJoin,
    isPending = false,
}: GroupSelfJoinButtonProps) {
    const notice =
        leaderCount > 1
            ? { notified: "Lederne", pronoun: "De" }
            : leaderCount === 1
              ? { notified: "Lederen", pronoun: "Hen" }
              : hasContactEmail
                ? { notified: "Gruppa", pronoun: "De" }
                : null;

    return (
        <AlertDialog>
            <AlertDialogTrigger
                render={
                    <Button disabled={isPending}>
                        <UserPlus />
                        Be om å bli med
                    </Button>
                }
            />
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Be om å bli med i {groupName}?
                    </AlertDialogTitle>
                    {notice ? (
                        <AlertDialogDescription>
                            {notice.notified} får beskjed og godkjenner
                            forespørselen. {notice.pronoun} vil gi deg
                            nødvendige tilganger for å delta i gruppen.
                        </AlertDialogDescription>
                    ) : null}
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel variant="outline" size="default">
                        Avbryt
                    </AlertDialogCancel>
                    <AlertDialogClose
                        disabled={isPending}
                        onClick={onJoin}
                        render={<AlertDialogAction />}
                    >
                        Send forespørsel
                    </AlertDialogClose>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
