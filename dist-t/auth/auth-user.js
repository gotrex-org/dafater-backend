"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AUTH_USER_INCLUDE = void 0;
exports.toAuthUser = toAuthUser;
const tasks_access_1 = require("../modules/daily-tasks/tasks-access");
const wa_access_1 = require("../modules/wa-groups/wa-access");
exports.AUTH_USER_INCLUDE = {
    party: { select: { uid: true, id: true, name: true } },
    partner: { select: { id: true } },
};
function toAuthUser(user) {
    return {
        id: user.uid,
        intId: user.id,
        name: user.name,
        admin: user.admin,
        isPrimary: user.isPrimary,
        views: user.views,
        ledgerPartyIds: user.ledgerPartyIds ?? [],
        treasuryIds: user.treasuryIds ?? [],
        notifyTreasuryIds: user.notifyTreasuryIds ?? [],
        closeTreasuryIds: user.closeTreasuryIds ?? [],
        role: user.role,
        partyId: user.party?.uid,
        partyIntId: user.party?.id,
        partyName: user.party?.name,
        settlementLinked: !!user.partner,
        seesTasks: (0, tasks_access_1.seesTasks)(user),
        linksWa: (0, wa_access_1.linksWa)(user),
    };
}
//# sourceMappingURL=auth-user.js.map