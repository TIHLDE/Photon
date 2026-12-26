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
import { Input } from "@tihlde/ui/ui/input";
import {
    useEffect,
    useRef,
    useState,
    type ReactElement,
    type ReactNode,
} from "react";

type ConfirmDeleteDialogProps = {
    title: ReactNode;
    description: ReactNode;
    confirmLabel: string;
    onConfirm: () => void;
    isPending?: boolean;
    confirmationPhrase?: string;
} & (
    | {
          trigger: ReactElement;
          open?: never;
          onOpenChange?: never;
      }
    | {
          trigger?: never;
          open: boolean;
          onOpenChange: (open: boolean) => void;
      }
);

export function ConfirmDeleteDialog({
    trigger,
    open,
    onOpenChange,
    title,
    description,
    confirmLabel,
    onConfirm,
    isPending = false,
    confirmationPhrase,
}: ConfirmDeleteDialogProps) {
    const [confirmation, setConfirmation] = useState("");

    // Frasen må tømmes idet lukkingen starter: knappen kan fortsatt trykkes
    // mens dialogen animeres ut.
    useEffect(() => {
        if (!open) setConfirmation("");
    }, [open]);

    function handleOpenChange(next: boolean) {
        if (!next) setConfirmation("");
        onOpenChange?.(next);
    }

    const isConfirmationValid =
        !confirmationPhrase || confirmation === confirmationPhrase;

    const action = (
        <AlertDialogAction
            variant="destructive"
            disabled={isPending || !isConfirmationValid}
            onClick={() => {
                // Knappen er allerede deaktivert, men sjekken her
                // gjør at frasen ikke står og faller på `disabled`.
                if (isPending || !isConfirmationValid) return;
                onConfirm();
            }}
        >
            {confirmLabel}
        </AlertDialogAction>
    );

    return (
        <AlertDialog open={open} onOpenChange={handleOpenChange}>
            {trigger && <AlertDialogTrigger render={trigger} />}
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {description}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                {confirmationPhrase ? (
                    <div className="flex flex-col gap-2">
                        <p className="text-sm font-medium">
                            Skriv:{" "}
                            <span className="rounded bg-muted px-1 py-0.5 font-mono">
                                {confirmationPhrase}
                            </span>
                        </p>
                        <Input
                            value={confirmation}
                            onChange={(event) =>
                                setConfirmation(event.target.value)
                            }
                            placeholder="Skriv inn teksten over"
                            aria-label="Bekreft handling"
                            autoComplete="off"
                        />
                    </div>
                ) : null}
                <AlertDialogFooter>
                    <AlertDialogCancel variant="outline" size="default">
                        Avbryt
                    </AlertDialogCancel>
                    {trigger ? (
                        <AlertDialogClose
                            disabled={isPending || !isConfirmationValid}
                            render={action}
                        />
                    ) : (
                        action
                    )}
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

/**
 * `shown` beholder det forrige elementet mens dialogen animeres ut. Ellers
 * blir tittelen «undefined», siden `pending` allerede er nullet.
 */
export function usePendingConfirm<T>() {
    const [pending, setPending] = useState<T | null>(null);
    const lastShown = useRef<T | null>(null);
    if (pending) lastShown.current = pending;

    return {
        pending,
        shown: pending ?? lastShown.current,
        open: pending !== null,
        request: (item: T) => setPending(item),
        clear: () => setPending(null),
    };
}
