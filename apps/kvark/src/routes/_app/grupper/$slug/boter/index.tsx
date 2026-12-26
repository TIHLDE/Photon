import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useSuspenseQuery,
} from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";

import { authQueryOptions } from "#/api/auth";
import {
    batchUpdateUserFinesMutation,
    deleteFineMutation,
    getGroupBySlugQuery,
    getGroupFinesInfiniteQuery,
    getGroupFineStatisticsQuery,
    getGroupFineUsersInfiniteQuery,
    getGroupLawsQuery,
    getGroupMembersQuery,
    updateFineMutation,
} from "#/api/queries/groups";
import {
    GroupEditFineDialog,
    type EditFineValues,
} from "#/components/group-edit-fine-dialog";
import { SectionError } from "#/components/section-error";
import {
    GroupFinesTab,
    GroupFinesTabContent,
    GroupFinesTabFilters,
    GroupFinesTabHeader,
    GroupFinesTabList,
    GroupFinesTabRules,
    GroupFinesTabSelectedUser,
    GroupFinesTabStatistics,
    GroupFinesTabUserList,
} from "#/components/group-fines-tab";
import { useIsGroupLeaderOf, usePermission } from "#/hooks/use-permission";
import { extractErrorMessage } from "#/lib/api-error";
import {
    mapFine,
    mapFineUser,
    mapLaw,
    mapMember,
    sortMembersByName,
    type Fine,
} from "#/lib/group";

const searchSchema = z.object({
    botStatus: z
        .enum(["alle", "pending", "approved", "paid", "rejected"])
        .default("alle")
        .catch("alle"),
    botVisning: z.enum(["alle", "per-medlem"]).default("alle").catch("alle"),
    botBruker: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/_app/grupper/$slug/boter/")({
    validateSearch: searchSchema,
    component: GroupFinesPage,
});

function GroupFinesPage() {
    const { slug } = Route.useParams();

    const { data: apiGroup } = useSuspenseQuery(getGroupBySlugQuery(slug));

    const { data: session, isPending: isSessionPending } =
        useQuery(authQueryOptions);

    const { data: apiMembers } = useQuery(getGroupMembersQuery(slug, 0));

    const isLeader = useIsGroupLeaderOf(slug);

    const isArchived = Boolean(apiGroup.archivedAt);

    const isRoot = usePermission("root");

    // `viewerCanUseFines` tar ikke hensyn til root.
    const canViewFines = Boolean(apiGroup.viewerCanUseFines) || isRoot;

    // Serveren begrenser selv botlista til egne bøter for tidligere medlemmer.
    const canSeeOwnFines =
        !canViewFines && Boolean(apiGroup.viewerCanSeeOwnFines);

    const finesTabVisible = canViewFines || canSeeOwnFines;

    const { data: apiLaws } = useQuery({
        ...getGroupLawsQuery(slug),
        enabled: canViewFines,
    });

    const members = useMemo(
        () => sortMembersByName((apiMembers ?? []).map(mapMember)),
        [apiMembers],
    );

    const laws = useMemo(() => (apiLaws ?? []).map(mapLaw), [apiLaws]);

    const { botStatus, botVisning, botBruker } = Route.useSearch();
    const listGrouping = canSeeOwnFines ? "alle" : botVisning;

    const navigate = Route.useNavigate();

    const [editingFine, setEditingFine] = useState<Fine | null>(null);

    const [editFineError, setEditFineError] = useState<string | null>(null);

    const updateFine = useMutation(updateFineMutation);

    const batchUpdateUserFines = useMutation(batchUpdateUserFinesMutation);

    const deleteFine = useMutation(deleteFineMutation);

    const isFinesAdmin = Boolean(
        session && apiGroup.finesAdminId === session.user?.id,
    );

    const fineFilters = useMemo(
        () => ({
            ...(botStatus === "alle" ? {} : { status: botStatus }),
            ...(botBruker ? { userId: botBruker } : {}),
        }),
        [botStatus, botBruker],
    );

    const {
        data: apiFinePages,
        isError: finesFailed,
        hasNextPage: hasMoreFines,
        isFetchingNextPage: isLoadingMoreFines,
        fetchNextPage: fetchMoreFines,
    } = useInfiniteQuery({
        ...getGroupFinesInfiniteQuery(slug, fineFilters),
        enabled: canSeeOwnFines || (canViewFines && botVisning === "alle"),
    });

    const {
        data: apiFineUserPages,
        isError: fineUsersFailed,
        hasNextPage: hasMoreFineUsers,
        isFetchingNextPage: isLoadingMoreFineUsers,
        fetchNextPage: fetchMoreFineUsers,
    } = useInfiniteQuery({
        ...getGroupFineUsersInfiniteQuery(
            slug,
            botStatus === "alle" ? {} : { status: botStatus },
        ),
        enabled: canViewFines && botVisning === "per-medlem",
    });

    const { data: apiFineStatistics, isError: statisticsFailed } = useQuery({
        ...getGroupFineStatisticsQuery(slug),
        enabled: canViewFines,
    });

    const fines = useMemo(
        () =>
            (apiFinePages?.pages ?? []).flatMap((page) =>
                page.fines.map(mapFine),
            ),
        [apiFinePages],
    );

    const fineUsers = useMemo(
        () =>
            (apiFineUserPages?.pages ?? []).flatMap((page) =>
                page.users.map(mapFineUser),
            ),
        [apiFineUserPages],
    );

    const selectedFineUserName = useMemo(
        () =>
            botBruker
                ? (fineUsers.find((u) => u.id === botBruker)?.name ??
                  members.find((m) => m.id === botBruker)?.name)
                : undefined,
        [botBruker, fineUsers, members],
    );

    const canManageFines = (isFinesAdmin || isLeader || isRoot) && !isArchived;

    function openEditFine(fine: Fine) {
        setEditFineError(null);
        setEditingFine(fine);
    }

    function selectUser(botBruker: string | undefined) {
        void navigate({
            search: (prev) => ({
                ...prev,
                botBruker,
                botVisning: botBruker ? "alle" : prev.botVisning,
            }),
            resetScroll: false,
        });
    }

    async function handleEditFine(fine: Fine, values: EditFineValues) {
        setEditFineError(null);
        try {
            await updateFine.mutateAsync({
                groupSlug: slug,
                fineId: fine.id,
                data: values,
            });
            setEditingFine(null);
        } catch (error) {
            setEditFineError(await extractErrorMessage(error));
        }
    }

    if (!finesTabVisible && !isSessionPending)
        return <Navigate to="/grupper/$slug" params={{ slug }} replace />;
    const listFailed =
        listGrouping === "alle"
            ? finesFailed && !apiFinePages
            : fineUsersFailed && !apiFineUserPages;
    if (
        listFailed ||
        (canViewFines && statisticsFailed && !apiFineStatistics)
    ) {
        return (
            <SectionError message="Vi fikk ikke lastet bøtene. Prøv igjen senere." />
        );
    }
    return (
        <>
            <GroupFinesTab
                groupSlug={slug}
                canManage={canManageFines}
                ownFinesOnly={canSeeOwnFines}
                readOnly={isArchived}
                currentUserId={session?.user?.id}
                onApprove={(fine) =>
                    updateFine.mutate({
                        groupSlug: slug,
                        fineId: fine.id,
                        data: { status: "approved" },
                    })
                }
                onMarkPaid={(fine) =>
                    updateFine.mutate({
                        groupSlug: slug,
                        fineId: fine.id,
                        data: { status: "paid" },
                    })
                }
                onEdit={openEditFine}
                onDelete={(fine) =>
                    deleteFine.mutate({
                        groupSlug: slug,
                        fineId: fine.id,
                    })
                }
                onSaveDefense={(fine, defense) =>
                    updateFine.mutateAsync({
                        groupSlug: slug,
                        fineId: fine.id,
                        data: { defense },
                    })
                }
            >
                <GroupFinesTabHeader />
                <GroupFinesTabRules finesInfo={apiGroup.finesInfo} />
                <GroupFinesTabStatistics
                    statistics={apiFineStatistics}
                    memberCount={members.length}
                />
                <GroupFinesTabContent>
                    <GroupFinesTabFilters
                        grouping={listGrouping}
                        onGroupingChange={(botVisning) =>
                            navigate({
                                search: (prev) => ({
                                    ...prev,
                                    botVisning,
                                    botBruker: undefined,
                                }),
                                resetScroll: false,
                            })
                        }
                        status={botStatus}
                        onStatusChange={(botStatus) =>
                            navigate({
                                search: (prev) => ({ ...prev, botStatus }),
                                resetScroll: false,
                            })
                        }
                    />
                    {listGrouping === "alle" ? (
                        <>
                            {botBruker && (
                                <GroupFinesTabSelectedUser
                                    name={selectedFineUserName}
                                    onClear={() => selectUser(undefined)}
                                />
                            )}
                            <GroupFinesTabList
                                fines={fines}
                                hasMore={hasMoreFines}
                                isLoadingMore={isLoadingMoreFines}
                                onLoadMore={() => void fetchMoreFines()}
                            />
                        </>
                    ) : (
                        <GroupFinesTabUserList
                            users={fineUsers}
                            onSelectUser={selectUser}
                            onSettleAllForUser={(userId, status) =>
                                batchUpdateUserFines.mutate({
                                    groupSlug: slug,
                                    userId,
                                    data: { status },
                                })
                            }
                            hasMore={hasMoreFineUsers}
                            isLoadingMore={isLoadingMoreFineUsers}
                            onLoadMore={() => void fetchMoreFineUsers()}
                        />
                    )}
                </GroupFinesTabContent>
            </GroupFinesTab>
            <GroupEditFineDialog
                fine={editingFine}
                onOpenChange={(open) => {
                    if (!open) setEditingFine(null);
                }}
                laws={laws}
                onSubmit={handleEditFine}
                isSubmitting={updateFine.isPending}
                error={editFineError}
            />
        </>
    );
}
