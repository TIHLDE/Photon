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

const VIPPS_RETURN_PARAM = "betaling";

function vippsReturnUrl(): string {
    const url = new URL(window.location.href);
    url.searchParams.set(VIPPS_RETURN_PARAM, "vipps");
    return url.toString();
}

/** Fjerner merket med det samme, så det ikke blir med i bokmerker og lenker. */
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

// Medlemmet kan være tilbake før Vipps er ferdig med betalingen.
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

    // «pending» til serveren har avgjort plass eller venteliste.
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
        refetchIntervalInBackground: true,
    });
    const { data: session } = useQuery(authQueryOptions);

    // Same rule as the API.
    const isAdmin = useCanActOnResource([
        "events:update",
        "events:manage",
        "events:delete",
    ])(event.createdById);

    // Utloggede og alumner får 401 eller tom liste fra API-et.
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

    // Lista teller bare avklarte påmeldinger, så invalideringen ved påmelding
    // kommer for tidlig (#658). Vi reagerer på enhver statusendring, fordi køen
    // kan avgjøre plassen før vi rekker å hente `pending`.
    const queryClient = useQueryClient();
    const registrationStatus = event.registration?.status ?? null;
    const previousStatusRef = useRef<string | null | undefined>(undefined);
    useEffect(() => {
        const previous = previousStatusRef.current;
        previousStatusRef.current = registrationStatus;

        if (previous === undefined || previous === registrationStatus) return;
        if (registrationStatus === "pending") return;

        void invalidateEventRegistrations(queryClient, event.id);
    }, [registrationStatus, event.id, queryClient]);

    const eventRules = useEventRulesConsent(event.openToAlumni);
    const registerMutation = useMutation(registerForEventMutation);
    const unregisterMutation = useMutation(unregisterFromEventMutation);
    const payMutation = useMutation(createEventPaymentMutation);
    const confirmPaymentMutation = useMutation(confirmEventPaymentMutation);
    const favoriteMutation = useMutation(updateFavoriteEventMutation);

    const { data: favorites } = useQuery({
        ...getFavoriteEventsQuery(),
        enabled: Boolean(session),
    });
    const { data: pendingEvaluations } = useQuery({
        ...getUnansweredEvaluationsQuery(),
        enabled: Boolean(session),
    });
    const isFavorite = Boolean(
        favorites?.some((favorite) => favorite.eventId === event.id),
    );
    const organizerSlug = event.organizer?.slug;

    const now = useNow(event.registrationStart);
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
    // Plasser og venteliste er utdaterte i det påmeldingen åpner.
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

    // Når fristen går ut, gir serveren plassen videre til neste på ventelista.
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

    // Medlemmet er som regel tilbake før webhooken som registrerer betalingen,
    // så vi spør Vipps direkte.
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
                status = null;
            }
            if (cancelled) return;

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

    const failedAction =
        registerMutation.error ?? unregisterMutation.error ?? payMutation.error;
    const registrationError = failedAction
        ? registrationErrorMessage(failedAction)
        : null;

    const price = formatEventPrice(event.isPaidEvent, event.payInfo?.price);
    const registeredCount = event.registeredCount;
    // Kan ikke leses av `registrationState`: den er «joined» også når det er fullt.
    const isFull = event.capacity != null && registeredCount >= event.capacity;
    const hasPaid = event.registration?.hasPaid ?? false;
    const canBuyResoldTicket =
        event.isPaidEvent &&
        isFull &&
        (registrationState === "full" ||
            registrationState === "on-waitlist" ||
            registrationState === "closed");
    const isSubmitting =
        registerMutation.isPending ||
        unregisterMutation.isPending ||
        // `onSuccess` sender medlemmet til Vipps, så knappen er opptatt til
        // siden er forlatt.
        payMutation.isPending ||
        payMutation.isSuccess;
    // API-et avviser påmeldingen så lenge noe av dette mangler.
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
    // API-et gir `nextPage` også etter siste side, så antallet avgjør.
    const hasMoreRegistrants =
        hasNextPage && registrants.length < (registrantsTotalCount ?? 0);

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
        // API-et henter bildesamtykket fra profilen selv.
        registerMutation.mutate({ eventId: event.id });
    }

    function handleUnregister() {
        unregisterMutation.mutate({ eventId: event.id });
        setConfirmUnregister(false);
    }

    // «Tilbake» fra Vipps gjenoppretter siden slik den var, med betalingen
    // fortsatt markert som pågående.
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
                        // Samme påmelding: serveren avgjør om det blir plass eller kø.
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
                        // Med ledige plasser finnes det ingen kjøper.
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

/** Utloggede får ikke kontaktinfo, og profilsiden krever innlogging. */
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
