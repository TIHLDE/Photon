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
import { useRef, useState, type ReactElement, type ReactNode } from "react";

type ConfirmDeleteDialogProps = ConfirmDeleteContentProps &
    (
        | {
              /** Knappen som åpner dialogen. Bekreftelse lukker den igjen. */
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

type ConfirmDeleteContentProps = {
    /** Spørsmål som navngir det som slettes, f.eks. «Slette «Fadderuka»?». */
    title: ReactNode;
    /** Én linje om hva som forsvinner, og at det ikke kan angres. */
    description: ReactNode;
    /** Handlingen, kort og konkret: «Slett arrangement». */
    confirmLabel: string;
    onConfirm: () => void;
    isPending?: boolean;
    /** If set, this exact phrase must be entered before confirming. */
    confirmationPhrase?: string;
};

/**
 * Bekreftelse før noe slettes for godt. Erstatter `window.confirm`, slik at
 * teksten kan si hva som faktisk skjer og knappene ser ut som resten av appen.
 */
export function ConfirmDeleteDialog({
    trigger,
    open,
    onOpenChange,
    ...content
}: ConfirmDeleteDialogProps) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            {trigger && <AlertDialogTrigger render={trigger} />}
            <AlertDialogContent>
                <ConfirmDeleteContent
                    {...content}
                    closeOnConfirm={Boolean(trigger)}
                />
            </AlertDialogContent>
        </AlertDialog>
    );
}

function ConfirmDeleteContent({
    title,
    description,
    confirmLabel,
    onConfirm,
    isPending = false,
    confirmationPhrase,
    closeOnConfirm,
}: ConfirmDeleteContentProps & { closeOnConfirm: boolean }) {
    const [confirmation, setConfirmation] = useState("");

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
        <>
            <AlertDialogHeader>
                <AlertDialogTitle>{title}</AlertDialogTitle>
                <AlertDialogDescription>{description}</AlertDialogDescription>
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
                {closeOnConfirm ? (
                    <AlertDialogClose
                        disabled={isPending || !isConfirmationValid}
                        render={action}
                    />
                ) : (
                    action
                )}
            </AlertDialogFooter>
        </>
    );
}

/**
 * State for en bekreftelsesdialog som gjelder ett element i en liste.
 *
 * `shown` henger igjen på det forrige elementet mens dialogen animeres ut.
 * Uten det bytter tittelen til «undefined» i det halve sekundet lukkingen
 * tar, siden `pending` allerede er nullet når siste render kjører.
 */
export function usePendingConfirm<T>() {
    const [pending, setPending] = useState<T | null>(null);
    const lastShown = useRef<T | null>(null);
    if (pending) lastShown.current = pending;

    return {
        /** Elementet som venter på bekreftelse, eller `null`. */
        pending,
        /** Elementet dialogen skal vise — også mens den lukkes. */
        shown: pending ?? lastShown.current,
        open: pending !== null,
        request: (item: T) => setPending(item),
        clear: () => setPending(null),
    };
}
