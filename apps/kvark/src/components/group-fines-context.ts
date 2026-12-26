import { createContext, use } from "react";

import type { Fine } from "#/lib/group";

export type GroupFinesState = {
    groupSlug: string;
    canManage: boolean;
    /** Satt for den som har forlatt gruppen. */
    ownFinesOnly: boolean;
    readOnly: boolean;
    currentUserId?: string;
    onApprove: (fine: Fine) => void;
    onMarkPaid: (fine: Fine) => void;
    onEdit: (fine: Fine) => void;
    onDelete: (fine: Fine) => void;
    onSaveDefense: (fine: Fine, defense: string) => Promise<unknown>;
};

export const GroupFinesContext = createContext<GroupFinesState | null>(null);

export function useGroupFines(): GroupFinesState {
    const state = use(GroupFinesContext);
    if (!state) {
        throw new Error("Must be used inside <GroupFinesTab>");
    }
    return state;
}
