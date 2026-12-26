import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
    useSuspenseQuery,
} from "@tanstack/react-query";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@tihlde/ui/ui/alert-dialog";
import { MarkdownView } from "@tihlde/ui/complex/markdown";
import { Badge } from "@tihlde/ui/ui/badge";
import { Button } from "@tihlde/ui/ui/button";
import { Separator } from "@tihlde/ui/ui/separator";
import {
    ArrowLeft,
    CalendarDays,
    CalendarPlus,
    GraduationCap,
    MapPin,
    PencilLine,
    QrCode,
    Star,
    UserRound,
    UsersRound,
} from "lucide-react";

import { authQueryOptions } from "#/api/auth";
import {
    confirmEventPaymentMutation,
    createEventPaymentMutation,
    getEventByIdQuery,
    getEventRegistrationsInfiniteQuery,
    getFavoriteEventsQuery,
    invalidateEventRegistrations,
    registerForEventMutation,
    unregisterFromEventMutation,
    updateFavoriteEventMutation,
} from "#/api/queries/events";
import { getUnansweredEvaluationsQuery } from "#/api/queries/user";
import { DetailDateRange } from "#/components/detail-date-range";
import { DetailField } from "#/components/detail-field";
import { DetailHero } from "#/components/detail-hero";
import { DetailIdentity } from "#/components/detail-identity";
import {
    DetailPage,
    DetailPageBody,
    DetailPageColumns,
    DetailPageHeader,
    DetailPageSidebar,
} from "#/components/detail-page";
import { DetailsCard, DetailsCardItem } from "#/components/details-card";
import { EventQrDialog } from "#/components/event-qr-dialog";
import { EventRegistrantsDialog } from "#/components/event-registrants-dialog";
import { AllergyNudge } from "#/components/allergy-nudge";
import { FeideRefreshNudge } from "#/components/feide-refresh-nudge";
import { EventEvaluationNotice } from "#/components/event-evaluation-notice";
import { EventReactions } from "#/components/event-reactions";
import {
    EventRegistrationCard,
    EventRegistrationCardAwaitingPayment,
    EventRegistrationCardClosed,
    EventRegistrationCardConfirmingPayment,
    EventRegistrationCardContent,
    EventRegistrationCardError,
    EventRegistrationCardFull,
    EventRegistrationCardHeader,
    EventRegistrationCardJoined,
    EventRegistrationCardNoSignup,
    EventRegistrationCardNotEligible,
    EventRegistrationCardNotOpen,
    EventRegistrationCardOnWaitlist,
    EventRegistrationCardOpen,
    EventRegistrationCardProcessing,
    EventRegistrationCardStats,
    EventRegistrationCardTicketPurchase,
    EventRegistrationCardTimeline,
} from "#/components/event-registration-card";
import { EventRulesConsent } from "#/components/event-rules-consent";
import { IconActionButton } from "#/components/icon-action-button";
import { MapLink } from "#/components/map-link";
import { richRegistry } from "#/components/markdown/directives/presets";
import { ShareButton } from "#/components/share-button";
import { useEventRulesConsent } from "#/hooks/use-event-rules-consent";
import { useNow } from "#/hooks/use-now";
import { useCanActOnResource, usePermission } from "#/hooks/use-permission";
import { buildGoogleCalendarUrl } from "#/lib/calendar-url";
import { buildMapsUrls } from "#/lib/maps";
import {
    deriveRegistrationState,
    formatCountdown,
    formatTimeUntil,
    toEventDeadline,
    formatEventDate,
    formatEventPrice,
    formatEventTime,
    priorityPoolLabels,
    registrationErrorMessage,
    registrationPollInterval,
    TICKET_RESALE_GROUP_URL,
} from "#/lib/event";

/**
 * Merket vi henger på `returnUrl` når medlemmet sendes til Vipps, så sida
 * kjenner igjen at den er kommet tilbake derfra.
 */
const VIPPS_RETURN_PARAM = "betaling";

/** Adressa Vipps skal sende medlemmet tilbake til — denne sida, merket. */
function vippsReturnUrl(): string {
    const url = new URL(window.location.href);
    url.searchParams.set(VIPPS_RETURN_PARAM, "vipps");
    return url.toString();
}

/**
 * Sier fra om vi nettopp kom tilbake fra Vipps — én gang. Merket fjernes fra
 * adressa med det samme: det hører til turen, ikke til sida, og skal ikke bli
 * med videre i en bokmerket lenke eller en oppfriskning.
 */
function consumeVippsReturn(): boolean {
    if (typeof window === "undefined") return false;

    const url = new URL(window.location.href);
    if (url.searchParams.get(VIPPS_RETURN_PARAM) !== "vipps") return false;

    url.searchParams.delete(VIPPS_RETURN_PARAM);
    window.history.replaceState(
        null,
        "",
        `${url.pathname}${url.search}${url.hash}`,
    );
    return true;
}

/**
 * Hvor mange ganger vi spør Vipps før vi gir opp, og hvor lenge vi venter
 * mellom forsøkene. Et svar kommer normalt på første forsøk; resten er til for
 * de gangene medlemmet er raskere tilbake enn Vipps rekker å bli ferdig.
 */
const PAYMENT_CONFIRM_ATTEMPTS = 6;
const PAYMENT_CONFIRM_RETRY_MS = 2_000;

export const Route = createFileRoute("/_app/arrangementer/$slug")({
    component: EventDetailPage,
    loader: ({ context, params }) =>
        context.queryClient.ensureQueryData(getEventByIdQuery(params.slug)),
});

function EventDetailPage() {
    const { slug } = Route.useParams();
    const navigate = useNavigate();

    // En fersk påmelding ligger som «pending» til serveren har avgjort plass
    // eller venteliste. Vi poller til den er avklart, ellers ville brukeren
    // blitt stående i behandling til de lastet siden på nytt. Intervallet
    // trappes ned med hvor lenge den har stått — se
    // `registrationPollInterval`.
    const pendingSinceRef = useRef<number | null>(null);
    const { data: event, refetch: refetchEvent } = useSuspenseQuery({
        ...getEventByIdQuery(slug),
        refetchInterval: (query) => {
            if (query.state.data?.registration?.status !== "pending") {
                pendingSinceRef.current = null;
                return false;
            }
            pendingSinceRef.current ??= Date.now();
            return registrationPollInterval(
                Date.now() - pendingSinceRef.current,
            );
        },
        // Pollingen står ellers stille når fanen ikke er i forgrunnen, og en
        // bruker som bytter fane mens vi behandler ville kommet tilbake til
        // «Behandler påmeldingen din …» som aldri gikk videre.
        refetchIntervalInBackground: true,
    });
    const { data: session } = useQuery(authQueryOptions);

    // Same rule as the API: the permission (a group-scoped one counts), or
    // having created the event.
    const isAdmin = useCanActOnResource([
        "events:update",
        "events:manage",
        "events:delete",
    ])(event.createdById);

    // Deltakerlisten er for medlemmer som selv kan melde seg på: den som kan
    // stille i rommet får se hvem andre som kommer. Utloggede og alumner får
    // antallet fra arrangementet selv, og ville bare fått 401/tomt her.
    const canRegisterSelf = usePermission("events:registrations:create");
    const canSeeRegistrants =
        Boolean(session) &&
        event.requiresSigningUp &&
        (canRegisterSelf || isAdmin);

    const {
        data: registrationPages,
        hasNextPage,
        isFetchingNextPage,
        fetchNextPage,
    } = useInfiniteQuery({
        ...getEventRegistrationsInfiniteQuery(event.id),
        enabled: canSeeRegistrants,
    });

    // Deltakerlista teller bare avklarte påmeldinger, og en fersk påmelding er
    // `pending` til køen har gitt den plass eller venteliste. Invalideringen
    // som skjer i det påmeldingen sendes treffer derfor et svar uten en selv.
    // Vi spør på nytt i det statusen faktisk lander (#658).
    //
    // Utløseren er en hvilken som helst endring i egen status, ikke bare
    // overgangen fra `pending`: løser køen plassen raskt nok, rekker aldri
    // arrangementet å bli hentet med `pending`, og en regel som krevde å ha
    // sett den ville stått over nettopp det tilfellet.
    const queryClient = useQueryClient();
    const registrationStatus = event.registration?.status ?? null;
    const previousStatusRef = useRef<string | null | undefined>(undefined);
    useEffect(() => {
        const previous = previousStatusRef.current;
        previousStatusRef.current = registrationStatus;

        // Første visning: ingen overgang å reagere på, og lista er allerede
        // fersk. Uten dette hadde hvert sidebesøk kostet en ekstra henting.
        if (previous === undefined || previous === registrationStatus) return;
        // «pending» er ikke et svar ennå — lista er uendret til køen har tatt
        // stilling, og vi venter på neste overgang.
        if (registrationStatus === "pending") return;

        void invalidateEventRegistrations(queryClient, event.id);
    }, [registrationStatus, event.id, queryClient]);

    // Et arrangement som er åpnet for alumni kan meldes på av folk uten
    // påmeldingsretten, og de trenger avhukingen like mye som medlemmene.
    const eventRules = useEventRulesConsent(event.openToAlumni);
    const registerMutation = useMutation(registerForEventMutation);
    const unregisterMutation = useMutation(unregisterFromEventMutation);
    const payMutation = useMutation(createEventPaymentMutation);
    const confirmPaymentMutation = useMutation(confirmEventPaymentMutation);
    const favoriteMutation = useMutation(updateFavoriteEventMutation);

    // Arrangementet sier ikke selv om det er en favoritt, så favorittlisten —
    // som uansett ligger i cachen fra profilen — avgjør det.
    const { data: favorites } = useQuery({
        ...getFavoriteEventsQuery(),
        enabled: Boolean(session),
    });
    // Evalueringer man skylder svar på sperrer påmeldingen i API-et. Uten
    // dette møtte medlemmet sperren som en feilmelding etter at de hadde
    // trykket, uten lenke til skjemaet som løser den opp.
    const { data: pendingEvaluations } = useQuery({
        ...getUnansweredEvaluationsQuery(),
        enabled: Boolean(session),
    });
    const isFavorite = Boolean(
        favorites?.some((favorite) => favorite.eventId === event.id),
    );
    const organizerSlug = event.organizer?.slug;

    // Klokka som teller ned mot at påmeldingen åpner. Uten den sto både
    // «åpner om …» og selve tilstanden stille til siden ble lastet på nytt.
    const now = useNow(event.registrationStart);
    // Betalingsfristen har sin egen klokke: den løper i et helt annet vindu
    // enn påmeldingsåpningen, og en felles klokke ville stått stille i det
    // ene tilfellet mens den tikket i det andre.
    const paymentExpiresAt = event.registration?.paymentExpiresAt ?? null;
    const paymentNow = useNow(paymentExpiresAt);
    const paymentExpiresInLabel = paymentExpiresAt
        ? formatCountdown(paymentExpiresAt, paymentNow)
        : undefined;
    const registrationState = deriveRegistrationState(
        {
            registration: event.registration,
            closed: event.closed,
            requiresSigningUp: event.requiresSigningUp,
            isPaidEvent: event.isPaidEvent,
            registrationStart: event.registrationStart,
            registrationEnd: event.registrationEnd,
            endTime: event.endTime,
            capacity: event.capacity,
            registeredCount: event.registeredCount,
        },
        now,
    );
    const isOnWaitlist = registrationState === "on-waitlist";
    const [confirmUnregister, setConfirmUnregister] = useState(false);
    // Tallene i kortet — plasser og venteliste — er fra før påmeldingen åpnet,
    // og på et populært arrangement er de utdaterte i samme sekund. Vi henter
    // arrangementet på nytt i det klokka passerer åpningen, så knappen som
    // dukker opp står ved siden av riktige tall.
    const wasNotOpenRef = useRef(false);
    useEffect(() => {
        if (registrationState === "not-open") {
            wasNotOpenRef.current = true;
            return;
        }
        if (!wasNotOpenRef.current) return;
        wasNotOpenRef.current = false;
        void refetchEvent();
    }, [registrationState, refetchEvent]);

    // Når betalingsfristen løper ut mens sida står åpen, er plassen allerede
    // på vei videre til neste på ventelista. Vi henter arrangementet på nytt
    // i samme øyeblikk, så kortet viser den plassen medlemmet faktisk har —
    // ikke en Vipps-knapp som API-et vil avvise.
    const paymentExpiredRef = useRef(false);
    useEffect(() => {
        if (paymentExpiresInLabel !== null) {
            paymentExpiredRef.current = false;
            return;
        }
        if (paymentExpiredRef.current) return;
        paymentExpiredRef.current = true;
        void refetchEvent();
    }, [paymentExpiresInLabel, refetchEvent]);

    // Vipps sender medlemmet tilbake i det de har godkjent i appen — som
    // regel før webhooken som registrerer betalingen har rukket fram. Uten
    // dette landet de på «venter på betaling» og måtte laste sida på nytt til
    // webhooken tilfeldigvis kom. Vi spør heller Vipps direkte.
    const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
    useEffect(() => {
        if (consumeVippsReturn()) setIsConfirmingPayment(true);
    }, []);

    const confirmPayment = confirmPaymentMutation.mutateAsync;
    useEffect(() => {
        if (!isConfirmingPayment) return;

        let cancelled = false;
        let timeout: ReturnType<typeof setTimeout> | undefined;

        const ask = async (attempt: number) => {
            let status: string | null = null;
            try {
                status = (await confirmPayment({ eventId: event.id })).status;
            } catch {
                // Nettverket eller API-et svikta. Det er ikke et svar om
                // betalingen, så vi behandler det som «vet ikke ennå».
                status = null;
            }
            if (cancelled) return;

            // «pending» er det eneste som er verdt å vente på: betalingen er
            // underveis hos Vipps. Alt annet er et svar, og da er
            // arrangementet selv fasiten på hva medlemmet sitter igjen med.
            const keepWaiting = status === null || status === "pending";
            if (keepWaiting && attempt + 1 < PAYMENT_CONFIRM_ATTEMPTS) {
                timeout = setTimeout(
                    () => void ask(attempt + 1),
                    PAYMENT_CONFIRM_RETRY_MS,
                );
                return;
            }

            await refetchEvent();
            if (!cancelled) setIsConfirmingPayment(false);
        };

        void ask(0);

        return () => {
            cancelled = true;
            clearTimeout(timeout);
        };
    }, [isConfirmingPayment, event.id, confirmPayment, refetchEvent]);

    // Feil fra på- eller avmelding. Uten dette så knappen ut til å ikke gjøre
    // noe når API-et avviste forsøket.
    const failedAction =
        registerMutation.error ?? unregisterMutation.error ?? payMutation.error;
    const registrationError = failedAction
        ? registrationErrorMessage(failedAction)
        : null;

    const price = formatEventPrice(event.isPaidEvent, event.payInfo?.price);
    const registeredCount = event.registeredCount;
    // Fullt = ingen ledige plasser igjen. Medlemmet holder selv en av dem, så
    // dette kan ikke leses av `registrationState`, som står på «joined».
    const isFull = event.capacity != null && registeredCount >= event.capacity;
    const hasPaid = event.registration?.hasPaid ?? false;
    // Er et betalt arrangement fullt, er en billett noen selger den eneste
    // veien inn utenom ventelista — også etter at påmeldingen har stengt.
    const canBuyResoldTicket =
        event.isPaidEvent &&
        isFull &&
        (registrationState === "full" ||
            registrationState === "on-waitlist" ||
            registrationState === "closed");
    const isSubmitting =
        registerMutation.isPending ||
        unregisterMutation.isPending ||
        // Vipps-omdirigeringen skjer i `onSuccess`, så knappen skal stå som
        // opptatt helt til nettleseren faktisk har forlatt siden.
        payMutation.isPending ||
        payMutation.isSuccess;
    // API-et avviser påmeldingen uansett så lenge noe av dette mangler.
    const hasUnansweredEvaluations = (pendingEvaluations?.length ?? 0) > 0;
    const isRegistrationBlocked =
        eventRules.mustAccept || hasUnansweredEvaluations;
    const registrants = (registrationPages?.pages ?? []).flatMap((page) =>
        page.registeredUsers.map((u) => ({
            id: u.id,
            name: u.name,
            image: u.image,
        })),
    );
    const registrantsTotalCount = registrationPages?.pages[0]?.totalCount;
    // API-et gir `nextPage` også for siden etter den siste (sidetallene er
    // nullbaserte, grensen er ikke), så antallet avgjør når vi er ferdige.
    const hasMoreRegistrants =
        hasNextPage && registrants.length < (registrantsTotalCount ?? 0);

    // Kun steder som er valgt fra adressesøket har koordinater, og bare de
    // blir en kartlenke.
    const locationLabel = event.location ?? "";
    const mapsUrls = buildMapsUrls({
        label: locationLabel,
        lat: event.locationLat,
        lng: event.locationLng,
    });
    const locationValue = mapsUrls ? (
        <MapLink label={locationLabel} urls={mapsUrls} />
    ) : (
        locationLabel
    );

    // Hvem som er prioritert avgjør om det er verdt å melde seg på i det hele
    // tatt, så det står i detaljene sammen med de andre forbeholdene.
    // Enkeltpersoner står ikke her: den lista er bare for arrangøren.
    const priorityLabels = priorityPoolLabels(event.priorityPools ?? []);

    const calendarUrl = buildGoogleCalendarUrl({
        title: event.title,
        location: event.location ?? "",
        start: { iso: event.startTime },
        end: { iso: event.endTime },
    });

    function handleRegister() {
        if (!session) {
            navigate({ to: "/login", search: { redirectTo: location.href } });
            return;
        }
        // Bildesamtykket ligger på profilen, så påmeldingen sender det ikke —
        // API-et henter kontoinnstillingen selv.
        registerMutation.mutate({ eventId: event.id });
    }

    function handleUnregister() {
        unregisterMutation.mutate({ eventId: event.id });
        setConfirmUnregister(false);
    }

    // Nettleseren fryser siden når vi sender medlemmet til Vipps, og gir den
    // tilbake akkurat slik den var hvis de trykker «tilbake». Uten dette sto
    // knappen igjen som opptatt, og en betaling som ble avbrutt underveis lyste
    // rødt som om noe hadde gått galt. Vi nullstiller derfor betalingen og
    // henter arrangementet på nytt, så kortet viser tilstanden slik den faktisk
    // er nå.
    const resetPayment = payMutation.reset;
    useEffect(() => {
        function handlePageShow(pageEvent: PageTransitionEvent) {
            if (!pageEvent.persisted) return;
            resetPayment();
            void refetchEvent();
        }

        window.addEventListener("pageshow", handlePageShow);
        return () => window.removeEventListener("pageshow", handlePageShow);
    }, [resetPayment, refetchEvent]);

    // Betalingen skjer hos Vipps: vi ber API-et om en kasse og sender
    // medlemmet dit. `returnUrl` er siden de står på, så de kommer tilbake hit
    // med betalingen registrert.
    function handlePay() {
        payMutation.mutate(
            {
                eventId: event.id,
                data: {
                    returnUrl: vippsReturnUrl(),
                    userFlow: "WEB_REDIRECT",
                },
            },
            {
                onSuccess: (payment) => {
                    window.location.href = payment.checkoutUrl;
                },
            },
        );
    }

    function renderRegistrationState(): ReactNode {
        // Vises bare i tilstandene der medlemmet ellers kunne ha meldt seg på —
        // å be noen godkjenne reglene på et arrangement som er stengt hjelper
        // ingen. Før påmeldingen åpner er hele poenget: de skal oppdage det i
        // god tid.
        const blockers = (
            <>
                {eventRules.mustAccept && (
                    <EventRulesConsent
                        variant="inline"
                        message={
                            registrationState === "not-open"
                                ? "Gjør det nå, så er du klar når påmeldingen åpner."
                                : "Huk av, så kan du melde deg på med én gang."
                        }
                        onAccept={eventRules.acceptEventRules}
                        isSubmitting={eventRules.isSubmitting}
                        error={eventRules.error}
                    />
                )}
                {hasUnansweredEvaluations && (
                    <EventEvaluationNotice
                        evaluations={pendingEvaluations ?? []}
                    />
                )}
            </>
        );

        switch (registrationState) {
            case "no-signup":
                return <EventRegistrationCardNoSignup />;

            case "not-open":
                return (
                    <EventRegistrationCardNotOpen
                        opensInLabel={
                            event.registrationStart
                                ? formatTimeUntil(event.registrationStart, now)
                                : undefined
                        }
                    >
                        {blockers}
                    </EventRegistrationCardNotOpen>
                );

            case "open":
                return (
                    <EventRegistrationCardOpen
                        isBlocked={isRegistrationBlocked}
                        isSubmitting={isSubmitting}
                        onRegister={handleRegister}
                    >
                        {blockers}
                    </EventRegistrationCardOpen>
                );

            case "full":
                return (
                    <EventRegistrationCardFull
                        waitlistCount={event.waitlistCount}
                        isBlocked={isRegistrationBlocked}
                        isSubmitting={isSubmitting}
                        // Ventelista er samme påmelding: serveren avgjør om
                        // det ble plass eller kø.
                        onJoinWaitlist={handleRegister}
                    >
                        {blockers}
                    </EventRegistrationCardFull>
                );

            case "processing":
                return <EventRegistrationCardProcessing />;

            case "joined":
                return (
                    <EventRegistrationCardJoined
                        hasPaid={hasPaid}
                        // Har man betalt for plassen sin, er billetten noe man
                        // kan bli sittende igjen med. Da tilbyr vi samme utvei
                        // som før: legg den ut i Facebook-gruppa. Men bare når
                        // arrangementet er fullt — er det ledige plasser igjen,
                        // finnes det ingen kjøper, og tilbudet er bare støy.
                        ticketResaleUrl={
                            hasPaid && isFull
                                ? TICKET_RESALE_GROUP_URL
                                : undefined
                        }
                        onUnregister={() => setConfirmUnregister(true)}
                    >
                        <AllergyNudge eventId={event.id} hasPaid={hasPaid} />
                        <EventQrDialog
                            title={event.title}
                            registrantName={session?.user?.name ?? "Deltaker"}
                            userId={session?.user?.id}
                            trigger={
                                <Button className="w-full">
                                    <QrCode />
                                    Påmeldingsbevis
                                </Button>
                            }
                        />
                    </EventRegistrationCardJoined>
                );

            case "awaiting-payment":
                return isConfirmingPayment ? (
                    <EventRegistrationCardConfirmingPayment />
                ) : (
                    <EventRegistrationCardAwaitingPayment
                        deadline={
                            paymentExpiresAt
                                ? toEventDeadline(paymentExpiresAt)
                                : undefined
                        }
                        expiresInLabel={paymentExpiresInLabel}
                        isSubmitting={isSubmitting}
                        onPay={handlePay}
                        onUnregister={() => setConfirmUnregister(true)}
                    />
                );

            case "on-waitlist":
                return (
                    <EventRegistrationCardOnWaitlist
                        position={
                            event.registration?.waitlistPosition ?? undefined
                        }
                        onUnregister={() => setConfirmUnregister(true)}
                    />
                );

            case "closed":
                return <EventRegistrationCardClosed />;

            case "not-eligible":
                return <EventRegistrationCardNotEligible />;

            default: {
                const _exhaustive: never = registrationState;
                return _exhaustive;
            }
        }
    }

    return (
        <DetailPage>
            <div>
                <Button
                    variant="ghost"
                    size="sm"
                    render={<Link to="/arrangementer" />}
                >
                    <ArrowLeft />
                    Alle arrangementer
                </Button>
            </div>
            <DetailHero
                imageUrl={event.image ?? undefined}
                alt={event.imageAlt ?? undefined}
            />
            <DetailPageColumns>
                <DetailPageHeader>
                    <div className="flex items-center justify-between gap-2">
                        {organizerSlug ? (
                            <Link
                                to="/grupper/$slug"
                                params={{ slug: organizerSlug }}
                                className="flex min-w-0"
                            >
                                <DetailIdentity
                                    name={event.organizer?.name ?? "TIHLDE"}
                                    logoUrl={
                                        event.organizer?.image ?? undefined
                                    }
                                />
                            </Link>
                        ) : (
                            <DetailIdentity
                                name={event.organizer?.name ?? "TIHLDE"}
                                logoUrl={event.organizer?.image ?? undefined}
                            />
                        )}
                        <div className="flex items-center gap-1">
                            {session ? (
                                <IconActionButton
                                    icon={Star}
                                    variant={isFavorite ? "favorite" : "ghost"}
                                    // Favoritt er også påmeldingsvarselet, så
                                    // knappen sier hva den faktisk gjør.
                                    label={
                                        isFavorite
                                            ? "Fjern fra favoritter – skrur av varselet"
                                            : "Legg til i favoritter – få varsel én time før påmeldingen åpner"
                                    }
                                    onClick={() =>
                                        favoriteMutation.mutate({
                                            eventId: event.id,
                                            data: { isFavorite: !isFavorite },
                                        })
                                    }
                                />
                            ) : null}
                            {event.reactionsAllowed && session?.user ? (
                                <EventReactions event={event} />
                            ) : null}
                            <ShareButton label="Del arrangement" />
                            {isAdmin ? (
                                <IconActionButton
                                    icon={PencilLine}
                                    label="Rediger arrangement"
                                    render={
                                        <Link
                                            to="/admin/arrangementer/$eventId"
                                            params={{ eventId: event.id }}
                                        />
                                    }
                                />
                            ) : null}
                        </div>
                    </div>
                    <h1 className="text-3xl md:text-4xl">{event.title}</h1>

                    <div className="hidden flex-wrap items-center gap-x-4 gap-y-2 lg:flex">
                        <DetailField
                            icon={CalendarDays}
                            value={`${formatEventDate(event.startTime)}, kl. ${formatEventTime(event.startTime)}`}
                        />
                        <DetailField icon={MapPin} value={locationValue} />
                    </div>
                </DetailPageHeader>
                <DetailPageSidebar>
                    <DetailsCard title="Detaljer">
                        <DetailsCardItem>
                            <DetailDateRange
                                start={{
                                    date: formatEventDate(event.startTime),
                                    time: formatEventTime(event.startTime),
                                }}
                                end={{
                                    date: formatEventDate(event.endTime),
                                    time: formatEventTime(event.endTime),
                                }}
                                action={
                                    <IconActionButton
                                        icon={CalendarPlus}
                                        label="Legg til i kalender"
                                        render={
                                            <a
                                                href={calendarUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                            />
                                        }
                                    />
                                }
                            />
                        </DetailsCardItem>
                        <DetailsCardItem>
                            <DetailField icon={MapPin} value={locationValue} />
                        </DetailsCardItem>
                        {event.restrictedToInstitute && (
                            <DetailsCardItem>
                                <DetailField
                                    icon={GraduationCap}
                                    label="Kun for"
                                    value={`Studenter ved ${event.restrictedToInstitute.shortName}`}
                                />
                            </DetailsCardItem>
                        )}
                        {priorityLabels.length > 0 && (
                            <DetailsCardItem>
                                <DetailField
                                    icon={Star}
                                    label={
                                        event.onlyAllowPrioritized
                                            ? "Kun for"
                                            : "Prioritert"
                                    }
                                    value={
                                        <span className="flex flex-wrap justify-start gap-1.5">
                                            {priorityLabels.map((label) => (
                                                <Badge
                                                    key={label}
                                                    variant="secondary"
                                                >
                                                    {label}
                                                </Badge>
                                            ))}
                                        </span>
                                    }
                                />
                            </DetailsCardItem>
                        )}
                        {(event.contactPerson || event.contactInfo) && (
                            <DetailsCardItem>
                                <DetailField
                                    icon={UserRound}
                                    label="Kontaktperson"
                                    value={
                                        <ContactValue
                                            person={event.contactPerson}
                                            info={event.contactInfo}
                                        />
                                    }
                                />
                            </DetailsCardItem>
                        )}
                    </DetailsCard>

                    <FeideRefreshNudge
                        eventId={event.id}
                        hasPriority={priorityLabels.length > 0}
                    />

                    <EventRegistrationCard>
                        <EventRegistrationCardHeader price={price}>
                            {canSeeRegistrants ? (
                                <EventRegistrantsDialog
                                    title={event.title}
                                    registrants={registrants}
                                    totalCount={registrantsTotalCount}
                                    hasMore={hasMoreRegistrants}
                                    isLoadingMore={isFetchingNextPage}
                                    onLoadMore={() => {
                                        void fetchNextPage();
                                    }}
                                    trigger={
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label="Se alle påmeldte"
                                        >
                                            <UsersRound />
                                        </Button>
                                    }
                                />
                            ) : null}
                        </EventRegistrationCardHeader>
                        <EventRegistrationCardContent>
                            {/* Uten påmelding er både tidslinjen og «0/∞
                                påmeldte» bare støy. */}
                            {registrationState !== "no-signup" && (
                                <>
                                    <EventRegistrationCardTimeline
                                        registrationState={registrationState}
                                        opensAt={
                                            event.registrationStart
                                                ? toEventDeadline(
                                                      event.registrationStart,
                                                  )
                                                : undefined
                                        }
                                        closesAt={
                                            event.registrationEnd
                                                ? toEventDeadline(
                                                      event.registrationEnd,
                                                  )
                                                : undefined
                                        }
                                        unregisterDeadline={
                                            event.cancellationDeadline
                                                ? toEventDeadline(
                                                      event.cancellationDeadline,
                                                  )
                                                : undefined
                                        }
                                        hasPaid={hasPaid}
                                    />
                                    <EventRegistrationCardStats
                                        capacity={event.capacity}
                                        registeredCount={registeredCount}
                                        waitlistCount={event.waitlistCount}
                                    />
                                </>
                            )}
                            {renderRegistrationState()}
                            {canBuyResoldTicket && (
                                <EventRegistrationCardTicketPurchase
                                    url={TICKET_RESALE_GROUP_URL}
                                />
                            )}
                            {registrationError && (
                                <EventRegistrationCardError
                                    title={
                                        payMutation.error
                                            ? "Betalingen kunne ikke startes"
                                            : undefined
                                    }
                                >
                                    {registrationError}
                                </EventRegistrationCardError>
                            )}
                        </EventRegistrationCardContent>
                    </EventRegistrationCard>

                    <AlertDialog
                        open={confirmUnregister}
                        onOpenChange={setConfirmUnregister}
                    >
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>
                                    {isOnWaitlist
                                        ? "Er du sikker på at du vil forlate ventelisten?"
                                        : "Er du sikker på at du vil melde deg av?"}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                    {isOnWaitlist
                                        ? "Melder du deg på igjen, stiller du bakerst i køen."
                                        : "Plassen går videre til første på ventelista, og arrangementet kan være fullt om du ombestemmer deg."}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel
                                    variant="outline"
                                    size="default"
                                >
                                    Avbryt
                                </AlertDialogCancel>
                                <AlertDialogAction
                                    variant="destructive"
                                    disabled={unregisterMutation.isPending}
                                    onClick={handleUnregister}
                                >
                                    {isOnWaitlist
                                        ? "Forlat venteliste"
                                        : "Meld deg av"}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </DetailPageSidebar>
                <DetailPageBody>
                    {event.description ? (
                        <>
                            <Separator />
                            <MarkdownView
                                registry={richRegistry}
                                source={event.description}
                            />
                        </>
                    ) : null}
                </DetailPageBody>
            </DetailPageColumns>
        </DetailPage>
    );
}

/**
 * Navnet til kontaktpersonen, med kontaktinfoen under. Arrangørens egen
 * kontaktinfo går foran e-posten. Begge er null for utloggede, som bare får
 * navnet — profilsiden krever dessuten innlogging, så da blir det ren tekst.
 */
function ContactValue({
    person,
    info,
}: {
    person: { id: string; name: string; email: string | null } | null;
    info: string | null;
}) {
    const contact = info ?? person?.email ?? null;

    if (!contact) {
        return person?.name ?? null;
    }

    return (
        <span className="flex flex-col items-start">
            {person ? (
                <Link to="/profil/$id" params={{ id: person.id }}>
                    {person.name}
                </Link>
            ) : null}
            <span className="text-muted-foreground">{contact}</span>
        </span>
    );
}
