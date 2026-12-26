import { cn } from "@tihlde/ui/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@tihlde/ui/ui/alert";
import { Badge } from "@tihlde/ui/ui/badge";
import { Button } from "@tihlde/ui/ui/button";
import { VippsButton } from "@tihlde/ui/ui/vipps-button";
import { Card, CardContent, CardHeader, CardTitle } from "@tihlde/ui/ui/card";
import { Progress } from "@tihlde/ui/ui/progress";
import {
    AlertCircle,
    Ban,
    CalendarCheck,
    CheckCircle2,
    CreditCard,
    Hourglass,
    Lock,
    Tag,
    Ticket,
    Users,
    type LucideIcon,
} from "lucide-react";
import { Fragment, type ReactNode } from "react";

import type {
    EventDeadline,
    EventPrice,
    EventRegistrationState,
} from "#/lib/event";

export function EventRegistrationCard({ children }: { children: ReactNode }) {
    return <Card>{children}</Card>;
}

type EventRegistrationCardHeaderProps = {
    price: EventPrice;
    children?: ReactNode;
};

export function EventRegistrationCardHeader({
    price,
    children,
}: EventRegistrationCardHeaderProps) {
    return (
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>Påmelding</CardTitle>
            <div className="flex items-center gap-2">
                {price.kind === "paid" && (
                    <Badge variant="secondary">
                        <Tag />
                        {price.label}
                    </Badge>
                )}
                {children}
            </div>
        </CardHeader>
    );
}

export function EventRegistrationCardContent({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <CardContent className="flex flex-col gap-4">{children}</CardContent>
    );
}

type EventRegistrationCardTimelineProps = {
    registrationState: EventRegistrationState;
    opensAt?: EventDeadline;
    closesAt?: EventDeadline;
    unregisterDeadline?: EventDeadline;
    hasPaid: boolean;
};

export function EventRegistrationCardTimeline(
    props: EventRegistrationCardTimelineProps,
) {
    const points = buildTimeline(props);
    if (points.length < 2) return null;

    return (
        // Samme oppsett på alle skjermstørrelser: første punkt helt til
        // venstre, siste helt til høyre og en strek imellom. Punktene har
        // `min-w-0` så teksten bryter i stedet for å presse kortet — og
        // dermed hele sida — ut av skjermen når det er tre punkter på mobil.
        <div className="flex items-center gap-2 text-sm sm:gap-3">
            {points.map((point, i) => (
                <Fragment key={point.label}>
                    {i > 0 ? (
                        <div className="h-px min-w-2 flex-1 bg-border" />
                    ) : null}
                    <div
                        className={cn(
                            "flex min-w-0 flex-col gap-0.5",
                            i > 0 && i === points.length - 1 && "text-right",
                            i > 0 && i < points.length - 1 && "text-center",
                        )}
                    >
                        <span>{point.label}</span>
                        <span className="text-muted-foreground">
                            {point.day}
                        </span>
                        <span className="text-muted-foreground">
                            kl. {point.time}
                        </span>
                    </div>
                </Fragment>
            ))}
        </div>
    );
}

type EventRegistrationCardStatsProps = {
    capacity: number | null;
    registeredCount: number;
    waitlistCount: number;
};

export function EventRegistrationCardStats({
    capacity,
    registeredCount,
    waitlistCount,
}: EventRegistrationCardStatsProps) {
    const capacityLabel = capacity === null ? "∞" : String(capacity);
    const progress =
        capacity === null || capacity === 0
            ? null
            : Math.min(100, Math.round((registeredCount / capacity) * 100));

    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-sm">
                <Users className="size-4 text-muted-foreground" />
                <span className="tabular-nums">
                    {registeredCount}/{capacityLabel} påmeldte
                </span>
                {waitlistCount > 0 ? (
                    <span className="text-muted-foreground">
                        · {waitlistCount} venteliste
                    </span>
                ) : null}
            </div>
            {progress !== null ? <Progress value={progress} /> : null}
        </div>
    );
}

export function EventRegistrationCardNoSignup() {
    return (
        <StateMessage
            icon={CalendarCheck}
            title="Dette arrangementet har ikke påmelding"
            description="Bare møt opp."
        />
    );
}

type EventRegistrationCardNotOpenProps = {
    opensInLabel?: string;
    children?: ReactNode;
};

export function EventRegistrationCardNotOpen({
    opensInLabel = "en stund",
    children,
}: EventRegistrationCardNotOpenProps) {
    return (
        <>
            <StateMessage
                icon={AlertCircle}
                title={`Påmelding åpner om ${opensInLabel}`}
            />
            {children}
        </>
    );
}

type EventRegistrationCardOpenProps = {
    /** Noe medlemmet må gjøre først står i veien — reglene eller en evaluering. */
    isBlocked: boolean;
    isSubmitting: boolean;
    onRegister: () => void;
    children?: ReactNode;
};

export function EventRegistrationCardOpen({
    isBlocked,
    isSubmitting,
    onRegister,
    children,
}: EventRegistrationCardOpenProps) {
    return (
        <>
            {children}
            {/* Varselet forklarer hvorfor, og har handlingen som låser opp
                påmeldingen. En knapp ved siden av ville bare blitt avvist. */}
            {!isBlocked && (
                <Button
                    className="w-full"
                    disabled={isSubmitting}
                    onClick={onRegister}
                >
                    {isSubmitting ? "Melder deg på …" : "Meld deg på"}
                </Button>
            )}
        </>
    );
}

type EventRegistrationCardFullProps = {
    waitlistCount: number;
    /** Noe medlemmet må gjøre først står i veien — reglene eller en evaluering. */
    isBlocked: boolean;
    isSubmitting: boolean;
    onJoinWaitlist: () => void;
    children?: ReactNode;
};

/**
 * Fullt stopper aldri en påmelding: det finnes alltid en venteliste, og
 * plassen går videre til den som står først når noen melder seg av.
 */
export function EventRegistrationCardFull({
    waitlistCount,
    isBlocked,
    isSubmitting,
    onJoinWaitlist,
    children,
}: EventRegistrationCardFullProps) {
    return (
        <>
            <StateMessage
                icon={AlertCircle}
                title="Arrangementet er fullt"
                description={
                    waitlistCount > 0
                        ? `${waitlistCount} står på venteliste.`
                        : "Meld deg på ventelista, så får du plassen om noen melder seg av."
                }
            />
            {children}
            {/* Ventelista går gjennom samme påmelding, så den er stengt av
                samme grunn — knappen ville bare gitt en avvisning. */}
            {!isBlocked && (
                <Button
                    variant="outline"
                    className="w-full"
                    disabled={isSubmitting}
                    onClick={onJoinWaitlist}
                >
                    {isSubmitting
                        ? "Setter deg på ventelista …"
                        : "Meld meg på"}
                </Button>
            )}
        </>
    );
}

export function EventRegistrationCardProcessing() {
    return (
        <StateMessage
            icon={Hourglass}
            title="Behandler påmeldingen din …"
            description="Vi gir deg beskjed så snart plassen er klar."
        />
    );
}

type EventRegistrationCardJoinedProps = {
    /**
     * Satt når medlemmet har betalt for plassen. Da forsvinner avmeldingen:
     * systemet refunderer ikke automatisk, og API-et avviser forsøket.
     */
    hasPaid: boolean;
    /** Lenka til Facebook-gruppa for billettsalg. */
    ticketResaleUrl?: string;
    onUnregister: () => void;
    children?: ReactNode;
};

export function EventRegistrationCardJoined({
    hasPaid,
    ticketResaleUrl,
    onUnregister,
    children,
}: EventRegistrationCardJoinedProps) {
    return (
        <>
            <StateMessage
                icon={CheckCircle2}
                title="Du har plass på arrangementet!"
                description={
                    hasPaid
                        ? "Du har betalt, så plassen kan ikke meldes av."
                        : undefined
                }
            />
            {children}
            {ticketResaleUrl && (
                <TicketGroupLink url={ticketResaleUrl}>
                    Selg billetten din
                </TicketGroupLink>
            )}
            {/* En betalt plass kan ikke gis fra seg — den selges videre.
                API-et avviser avmeldingen uansett. */}
            {!hasPaid && (
                <Button
                    variant="destructive"
                    className="w-full"
                    onClick={onUnregister}
                >
                    Meld deg av
                </Button>
            )}
        </>
    );
}

type EventRegistrationCardAwaitingPaymentProps = PaymentDeadlineProps & {
    isSubmitting: boolean;
    onPay: () => void;
    onUnregister: () => void;
};

export function EventRegistrationCardAwaitingPayment({
    isSubmitting,
    onPay,
    onUnregister,
    ...deadline
}: EventRegistrationCardAwaitingPaymentProps) {
    return (
        <>
            <StateMessage
                icon={CreditCard}
                title="Plass reservert — venter på betaling"
                description={paymentDeadlineText(deadline)}
            />
            <VippsButton
                className="w-full"
                loading={isSubmitting}
                onClick={onPay}
            />
            <Button
                variant="ghost"
                className="w-full"
                disabled={isSubmitting}
                onClick={onUnregister}
            >
                Meld deg av
            </Button>
        </>
    );
}

/**
 * Vises mens vi spør Vipps om betalingen som nettopp ble gjennomført.
 * Da forsvinner både betalings- og avmeldingsknappen: betalingen er ute
 * av medlemmets hender, og et nytt trykk ville enten startet en betaling
 * til, eller meldt av en plass de akkurat har betalt for.
 */
export function EventRegistrationCardConfirmingPayment() {
    return (
        <StateMessage
            icon={Hourglass}
            title="Bekrefter betalingen …"
            description="Vi venter på svar fra Vipps."
        />
    );
}

type EventRegistrationCardOnWaitlistProps = {
    position?: number;
    onUnregister: () => void;
};

export function EventRegistrationCardOnWaitlist({
    position,
    onUnregister,
}: EventRegistrationCardOnWaitlistProps) {
    return (
        <>
            <StateMessage
                icon={Hourglass}
                title="Du er på venteliste"
                description={position ? `Posisjon ${position}` : undefined}
            />
            <Button variant="outline" className="w-full" onClick={onUnregister}>
                Forlat venteliste
            </Button>
        </>
    );
}

export function EventRegistrationCardClosed() {
    return <StateMessage icon={Lock} title="Påmelding er stengt" />;
}

export function EventRegistrationCardNotEligible({
    reason = "Dette arrangementet er ikke åpent for deg basert på årstrinn eller undergruppe.",
}: {
    reason?: string;
}) {
    return (
        <StateMessage
            icon={Ban}
            title="Du kan ikke melde deg på"
            description={reason}
        />
    );
}

/** Lenka til Facebook-gruppa for billettsalg, for dem som ikke har plass. */
export function EventRegistrationCardTicketPurchase({ url }: { url: string }) {
    return (
        <TicketGroupLink url={url}>
            Sjekk om noen selger billett
        </TicketGroupLink>
    );
}

type EventRegistrationCardErrorProps = {
    /**
     * Standarden gjelder påmeldingen; en betaling som ikke lot seg starte er
     * noe annet, og da ville «Påmeldingen gikk ikke gjennom» sendt medlemmet
     * ut på leting etter en påmelding som er helt i orden.
     */
    title?: string;
    children: ReactNode;
};

export function EventRegistrationCardError({
    title = "Påmeldingen gikk ikke gjennom",
    children,
}: EventRegistrationCardErrorProps) {
    return (
        <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>{children}</AlertDescription>
        </Alert>
    );
}

type StateMessageProps = {
    icon: LucideIcon;
    title: string;
    description?: string | null;
};

function StateMessage({ icon: Icon, title, description }: StateMessageProps) {
    return (
        <div className="flex items-start gap-2 text-sm">
            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="flex min-w-0 flex-col gap-1">
                <span>{title}</span>
                {description && (
                    <span className="text-sm text-muted-foreground">
                        {description}
                    </span>
                )}
            </div>
        </div>
    );
}

function TicketGroupLink({
    url,
    children,
}: {
    url: string;
    children: ReactNode;
}) {
    return (
        <Button
            variant="outline"
            className="w-full"
            render={<a href={url} target="_blank" rel="noreferrer" />}
        >
            <Ticket />
            {children}
        </Button>
    );
}

type PaymentDeadlineProps = {
    deadline?: EventDeadline;
    /**
     * «9:32», «0:14» — tida medlemmet har igjen på å betale, som teller ned
     * mens sida står åpen.
     * Betalingsvinduet er kort, så en frist på klokka sier lite: det som
     * betyr noe er hvor lenge det er til plassen gis videre. Satt til
     * `null` når fristen allerede har gått ut.
     */
    expiresInLabel?: string | null;
};

/**
 * Fristteksten under «Plass reservert — venter på betaling».
 *
 * Nedtellingen står først: vinduet er på minutter, og da er «7:31 igjen» det
 * medlemmet trenger å vite. Klokkeslettet blir stående ved siden av, så
 * fristen er til å planlegge etter når det er lenge igjen.
 */
function paymentDeadlineText({
    deadline,
    expiresInLabel,
}: PaymentDeadlineProps): string | null {
    // Uten frist står plassen til arrangøren rydder opp. Da er det
    // riktigere å si ingenting enn å dikte opp en frist.
    if (!deadline) return null;
    // Nedtellingen kan ha passert fristen før serveren har rukket å gi plassen
    // videre. Da er «betal innen 0 sekunder» feil — plassen er ute av
    // medlemmets hender, og det eneste ærlige er å si det.
    if (expiresInLabel === null) {
        return "Betalingsfristen er gått ut. Plassen kan ha gått videre til neste på ventelista.";
    }
    if (!expiresInLabel) {
        return `Betal innen ${deadline.day} kl. ${deadline.time}.`;
    }
    return `${expiresInLabel} igjen å betale (innen kl. ${deadline.time}).`;
}

type TimelinePoint = {
    label: string;
    day: string;
    time: string;
};

function buildTimeline(
    props: EventRegistrationCardTimelineProps,
): TimelinePoint[] {
    const points: TimelinePoint[] = [];
    if (props.opensAt) {
        points.push({
            label: props.registrationState === "not-open" ? "Åpner" : "Åpnet",
            ...props.opensAt,
        });
    }
    const showUnregister =
        !props.hasPaid &&
        (props.registrationState === "joined" ||
            props.registrationState === "awaiting-payment");
    if (showUnregister && props.unregisterDeadline) {
        points.push({
            label: "Avmelding",
            ...props.unregisterDeadline,
        });
    }
    if (props.closesAt) {
        points.push({
            label: props.registrationState === "closed" ? "Lukket" : "Lukker",
            ...props.closesAt,
        });
    }
    return points;
}
