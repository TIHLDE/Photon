import { createContext, use } from "react";

import type { Fine } from "#/lib/group";

export type GroupFinesState = {
    /** Gruppa botene hører til. Bøtebilder hentes per gruppe og bot. */
    groupSlug: string;
    /** Whether the viewer may approve, settle or delete the group's fines. */
    canManage: boolean;
    /**
     * Satt for den som har forlatt gruppen. Da er dette ikke gruppens botliste
     * lenger, men et oppslag i egne bøter: gruppens summer og medlemsoversikt
     * hører ikke hjemme her, og ingenting kan endres.
     */
    ownFinesOnly: boolean;
    readOnly: boolean;
    /** Den innloggede brukeren, som er den eneste som kan skrive forsvar. */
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
